// The free fallback when Claude can't read a label (no key, not signed in, offline): a text reader
// that runs on the phone. It reads words, not meaning. On the 100 test labels, reading each picture twice
// (as is, and in contrast-stretched grey) and dropping noise words finds the right wine first 50 times in
// 100, and in the top 5 62 times (reports/20261222-reader). Its files are served from public/ocr.
import type { Worker } from "tesseract.js";
import { labelWords, yearIn } from "./text";
import { readHebrew } from "./hebrewNames";
import type { LabelReading } from "./types";

import { tr } from "./i18n";
import { readPicture } from "./paddleClient";
import { wordsOfLines } from "./paddleOcr";
let worker: Promise<Worker> | null = null;
let hebrew: Promise<Worker> | null = null;
/** Progress for the screen: what the reader is doing, and how far (0-1). */
type Progress = (stage: "loading" | "reading", share: number) => void;
let report: Progress = () => {};
let pass = { i: 0, of: 1 }; // which read of how many, for one progress bar across them

function getWorker(): Promise<Worker> {
  const base = new URL(`${import.meta.env.BASE_URL}ocr/`, document.baseURI).href;
  worker ??= import("tesseract.js").then(({ createWorker }) =>
    createWorker("eng", 1, {
      workerPath: `${base}worker.min.js`, corePath: base, langPath: base, gzip: true,
      logger: (m: { status: string; progress: number }) =>
        m.status === "recognizing text" ? report("reading", (pass.i + (m.progress ?? 0)) / pass.of) : report("loading", m.progress ?? 0),
    }));
  worker.catch(() => (worker = null)); // try again next time
  return worker;
}

/** The Hebrew reader (0.6 MB more), set for labels: scattered words rather than a page of text. */
function getHebrewWorker(): Promise<Worker> {
  const base = new URL(`${import.meta.env.BASE_URL}ocr/`, document.baseURI).href;
  hebrew ??= import("tesseract.js").then(async ({ createWorker, PSM }) => {
    const w = await createWorker("heb", 1, {
      workerPath: `${base}worker.min.js`, corePath: base, langPath: base, gzip: true,
      logger: (m: { status: string; progress: number }) =>
        m.status === "recognizing text" ? report("reading", (pass.i + (m.progress ?? 0)) / pass.of) : report("loading", m.progress ?? 0),
    });
    await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    return w;
  });
  hebrew.catch(() => (hebrew = null));
  return hebrew;
}

/**
 * Black and white with the light evened out: each pixel against the average of a wide area around it, so
 * a label lit unevenly (dark at one end) still shows its letters. Light letters on a dark label become
 * black on white too (the letters are the smaller part). With the picture as it is, all 32 Hebrew test
 * labels read; a single cutoff for the whole picture lost the unevenly lit ones.
 */
export function evenLight(px: Uint8ClampedArray, w: number, h: number) {
  const y = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) y[i] = ((px[i * 4] * 77 + px[i * 4 + 1] * 150 + px[i * 4 + 2] * 29) >> 8) + 1;
  const ii = new Float64Array((w + 1) * (h + 1)); // sums over rectangles
  for (let r = 0; r < h; r++) {
    let row = 0;
    for (let c = 0; c < w; c++) {
      row += y[r * w + c];
      ii[(r + 1) * (w + 1) + c + 1] = ii[r * (w + 1) + c + 1] + row;
    }
  }
  const rad = Math.max(16, Math.floor(Math.max(w, h) / 6));
  const ratio = new Float32Array(w * h);
  let dark = 0, light = 0;
  for (let r = 0; r < h; r++) {
    const r0 = Math.max(0, r - rad), r1 = Math.min(h, r + rad + 1);
    for (let c = 0; c < w; c++) {
      const c0 = Math.max(0, c - rad), c1 = Math.min(w, c + rad + 1);
      const sum = ii[r1 * (w + 1) + c1] - ii[r0 * (w + 1) + c1] - ii[r1 * (w + 1) + c0] + ii[r0 * (w + 1) + c0];
      const q = y[r * w + c] / (sum / ((r1 - r0) * (c1 - c0)));
      ratio[r * w + c] = q;
      if (q < 0.75) dark++;
      else if (q > 1.33) light++;
    }
  }
  const inkIsDark = dark >= light;
  for (let i = 0; i < w * h; i++) {
    const ink = inkIsDark ? ratio[i] < 0.75 : ratio[i] > 1.33;
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = ink ? 0 : 255;
    px[i * 4 + 3] = 255;
  }
}

function blackAndWhite(plain: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = plain.width;
  c.height = plain.height;
  const img = plain.getContext("2d")!.getImageData(0, 0, c.width, c.height);
  evenLight(img.data, c.width, c.height);
  c.getContext("2d")!.putImageData(img, 0, 0);
  return c;
}

const HEBREW_WORD = /[\u05d0-\u05ea]{2,}/;

/**
 * Hebrew words on the label (for Israeli labels with no English). The picture as it is, then in black
 * and white if that gave fewer than two known names (grape, winery, region). On 16 Hebrew-only test labels (reports/20261223-hebrew): the
 * right wine in the top 5 for 16, against 0 with the English reader alone.
 */
export async function readHebrewOnDevice(photo: Blob, onProgress: Progress = () => {}, label?: Blob): Promise<Words> {
  report = onProgress;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => {
    timer = setTimeout(() => {
      const h = hebrew;
      hebrew = null;
      h?.then((x) => x.terminate()).catch(() => {});
      rej(new Error("Hebrew reading took too long."));
    }, 30_000);
  });
  try {
    return await Promise.race([readHebrewWords(photo, label), timeout]);
  } finally {
    clearTimeout(timer);
    report = () => {};
    pass = { i: 0, of: 1 };
  }
}

async function readHebrewWords(photo: Blob, label?: Blob): Promise<Words> {
  {
    const w = await getHebrewWorker();
    const [plain] = await readerPictures(label ?? photo, 1200);
    pass = { i: 0, of: 2 };
    const read = async (pic: HTMLCanvasElement) => wordsOf((await w.recognize(pic, {}, { blocks: true })).data).filter(([t]) => HEBREW_WORD.test(t));
    const names = (ws: Words) => readHebrew(ws.map(([t]) => t).join(" "), { misread: true }).text.split(" ").filter(Boolean).length;
    const words = await read(plain);
    if (names(words) >= 2) return words;
    pass.i = 1;
    const bw = await read(blackAndWhite(plain));
    return names(bw) > names(words) || (!words.length && bw.length) ? bw : words;
  }
}

/** Stop the reader (it may be stuck: iPhones can starve it of memory), so the next try starts fresh. */
function reset() {
  const w = worker;
  worker = null;
  w?.then((x) => x.terminate()).catch(() => {});
}

/** The picture at a reader-friendly size (long side up to `max`), as is and in contrast-stretched grey. */
export async function readerPictures(photo: Blob, max = 1200, enlarge = false): Promise<HTMLCanvasElement[]> {
  const bmp = await createImageBitmap(photo, { imageOrientation: "from-image" });
  let s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  // Second try for a weak match: a narrow picture (small label) enlarged to 1200 px wide, so small or
  // tall, narrow lettering ("PALAZZO DELLA TORRE") can be read. Not the first try: on the 100 test
  // labels enlarging every picture did worse (41 right first, against 50).
  if (enlarge && bmp.width * s < 1000) s = Math.min(1200 / bmp.width, 4800 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * s)), h = Math.max(1, Math.round(bmp.height * s));
  const plain = document.createElement("canvas");
  plain.width = w;
  plain.height = h;
  plain.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close?.();
  const grey = document.createElement("canvas");
  grey.width = w;
  grey.height = h;
  const g = grey.getContext("2d")!;
  const img = plain.getContext("2d")!.getImageData(0, 0, w, h);
  stretchGrey(img.data);
  g.putImageData(img, 0, 0);
  return [plain, grey];
}

/** Greyscale, then stretch so the darkest 1% is black and the lightest 1% white (sharp's normalise). */
export function stretchGrey(px: Uint8ClampedArray) {
  const hist = new Uint32Array(256);
  const n = px.length / 4;
  for (let i = 0; i < px.length; i += 4) {
    const y = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
    px[i] = y;
    hist[y]++;
  }
  let lo = 0, hi = 255, acc = 0;
  for (; lo < 255 && (acc += hist[lo]) < n * 0.01; lo++);
  acc = 0;
  for (; hi > 0 && (acc += hist[hi]) < n * 0.01; hi--);
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < px.length; i += 4) {
    const v = Math.max(0, Math.min(255, Math.round(((px[i] - lo) * 255) / span)));
    px[i] = px[i + 1] = px[i + 2] = v;
  }
}

export type Words = [string, number][];

/** The label reader's words for a picture (lib/paddleOcr.ts), long side up to 1600. Chinese characters
 * (its other alphabet) are dropped: on a Hebrew label it guesses them. */
async function readWithPaddle(photo: Blob): Promise<{ text: string; words: Words }> {
  const bmp = await createImageBitmap(photo, { imageOrientation: "from-image" });
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * s));
  c.height = Math.max(1, Math.round(bmp.height * s));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const lines = await readPicture(g.getImageData(0, 0, c.width, c.height));
  const kept = lines.filter((l) => !/[\u3000-\u9fff\uac00-\ud7af]/.test(l.text));
  return { text: kept.map((l) => l.text).join(" "), words: wordsOfLines(kept) };
}
/** Both readers: all the label reader's words, and the older reader's surer ones (confidence 70 or more,
 * three letters or more). On 148 real photos: 59 right first (24 with the older reader alone); on the
 * 100 catalogue labels 68 (47). */
const OLD_KEPT = (ws: Words) => ws.filter(([t, c]) => c >= 70 && t.length >= 3);
const wordsOf = (data: { blocks?: { paragraphs: { lines: { words: { text: string; confidence: number }[] }[] }[] }[] | null }): Words =>
  (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((w) => [w.text, Math.round(w.confidence)] as [string, number]))));
const usable = (ws: Words) => ws.filter(([t, c]) => c >= 60 && /\p{L}{3,}/u.test(t)).length;

/**
 * Read a label photo on the phone. With `label` (the label cut from the camera picture), that is read;
 * if it gives too little, the whole photo is read too. Throws if nothing usable was read, or after a minute.
 */
/** enlarge: read narrow pictures enlarged (the second try, when the first reading matched weakly). */
export async function readLabelOnDevice(photo: Blob, onProgress: Progress = () => {}, label?: Blob, enlarge = false): Promise<LabelReading> {
  report = onProgress;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => {
    timer = setTimeout(() => {
      reset();
      rej(new Error(tr("Couldn't read the label on this device in time. Type the name instead, or try a closer photo.")));
    }, 60_000);
  });
  const readAll = async (pics: HTMLCanvasElement[]) => {
    const w = await getWorker();
    const out = { text: "", words: [] as Words };
    pass = { i: 0, of: pics.length };
    for (const [i, pic] of pics.entries()) {
      pass.i = i;
      const { data } = await w.recognize(pic, {}, { text: true, blocks: true });
      out.text += ` ${data.text}`;
      out.words.push(...wordsOf(data));
    }
    return out;
  };
  // The label reader, alongside (not on the second, enlarged try: it reads small print as it is). It may
  // take long to download the first time: then this scan goes on without it, and it's ready next time.
  const paddle: Promise<{ text: string; words: Words } | null> = enlarge ? Promise.resolve(null) : (async () => {
    const one = await readWithPaddle(label ?? photo);
    if (!label || usable(one.words) >= 3) return one;
    const whole = await readWithPaddle(photo);
    return { text: `${one.text} ${whole.text}`, words: [...one.words, ...whole.words] };
  })().catch(() => null);
  try {
    const run = async () => {
      let r = await readAll(await readerPictures(label ?? photo, 1200, enlarge));
      if (label && usable(r.words) < 3) {
        const whole = await readAll(await readerPictures(photo, 1600, enlarge));
        r = { text: `${r.text} ${whole.text}`, words: [...r.words, ...whole.words] };
      }
      return r;
    };
    const old = await Promise.race([run(), timeout]);
    const p = await Promise.race([paddle, new Promise<null>((ok) => setTimeout(() => ok(null), 20_000))]);
    const { text, words } = p && p.words.length ? { text: `${p.text} ${old.text}`, words: [...p.words, ...OLD_KEPT(old.words)] } : old;
    // Each picture is read twice, so show each word once.
    const seen = new Set<string>();
    const shown = labelWords(text).split(" ").filter((w) => !seen.has(w.toLowerCase()) && seen.add(w.toLowerCase())).join(" ");
    if (!shown) {
      // No English words at all: perhaps a label in Hebrew only.
      const he = await readHebrewOnDevice(photo, onProgress, label).catch(() => [] as Words);
      if (!he.length) throw Object.assign(new Error(tr("Couldn't read any words on this photo. Type the name instead.")), { photo: true }); // the photo, not a fault
      const heText = he.map(([t]) => t).join(" ");
      return {
        producer: "", wine_name: heText, vintage: yearIn(text), country: "", region: "",
        wine_type: "unknown", grapes: [], visible_text: [heText], confidence: "low", onDevice: true, readerWords: he, hebrewOnly: true,
      };
    }
    return {
      producer: "", wine_name: shown, vintage: yearIn(text), country: "", region: "",
      wine_type: "unknown", grapes: [], visible_text: [shown], confidence: "low", onDevice: true, readerWords: words,
    };
  } finally {
    clearTimeout(timer);
    report = () => {};
    pass = { i: 0, of: 1 };
  }
}

/**
 * Several bottles in one photo: the words stand in separate columns, one per bottle. Each column is cut
 * from the photo (at full size) and read on its own by the label reader. Empty when the words make one
 * column, or the label reader can't load.
 */
export async function readBottles(photo: Blob): Promise<LabelReading[]> {
  const bmp = await createImageBitmap(photo, { imageOrientation: "from-image" });
  try {
    const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * s));
    c.height = Math.max(1, Math.round(bmp.height * s));
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(bmp, 0, 0, c.width, c.height);
    const lines = (await readPicture(g.getImageData(0, 0, c.width, c.height))).filter((l) => /\p{L}{2,}/u.test(l.text) && !/[\u3000-\u9fff\uac00-\ud7af]/.test(l.text));
    const cols = bottleColumns(lines.map((l) => l.box), c.width);
    if (cols.length < 2) return [];
    const out: LabelReading[] = [];
    for (const col of cols) {
      // The column's words, with room around them, from the full-size photo, at least 900 pixels tall.
      const padX = 0.04 * c.width, padY = 0.06 * c.height;
      const x0 = Math.max(0, col.x0 - padX) / s, x1 = Math.min(c.width, col.x1 + padX) / s;
      const y0 = Math.max(0, col.y0 - padY) / s, y1 = Math.min(c.height, col.y1 + padY) / s;
      const up = Math.max(1, 900 / (y1 - y0));
      const k = Math.min(up, 1600 / Math.max(x1 - x0, y1 - y0));
      const cc = document.createElement("canvas");
      cc.width = Math.max(1, Math.round((x1 - x0) * k));
      cc.height = Math.max(1, Math.round((y1 - y0) * k));
      const gg = cc.getContext("2d", { willReadFrequently: true })!;
      gg.drawImage(bmp, x0, y0, x1 - x0, y1 - y0, 0, 0, cc.width, cc.height);
      const got = (await readPicture(gg.getImageData(0, 0, cc.width, cc.height))).filter((l) => !/[\u3000-\u9fff\uac00-\ud7af]/.test(l.text));
      const text = got.map((l) => l.text).join(" ");
      const shown = labelWords(text);
      if (!shown) continue;
      out.push({ producer: "", wine_name: shown, vintage: yearIn(text), country: "", region: "", wine_type: "unknown", grapes: [],
        visible_text: [shown], confidence: "low", onDevice: true, readerWords: wordsOfLines(got) });
    }
    return out;
  } finally {
    bmp.close?.();
  }
}

/** Columns of words across the picture, split where no word stands for 3% of its width; each with at least
 * two lines of real words. Two to six columns, or none. */
export function bottleColumns(boxes: [number, number][][], width: number): { x0: number; x1: number; y0: number; y1: number }[] {
  const spans = boxes.map((b) => ({ x0: Math.min(...b.map((p) => p[0])), x1: Math.max(...b.map((p) => p[0])), y0: Math.min(...b.map((p) => p[1])), y1: Math.max(...b.map((p) => p[1])) }))
    .filter((b) => b.x1 - b.x0 < 0.4 * width) // a line across the whole photo is not on one bottle
    .sort((a, b) => a.x0 - b.x0);
  const cols: { x0: number; x1: number; y0: number; y1: number; n: number }[] = [];
  for (const b of spans) {
    const last = cols[cols.length - 1];
    if (last && b.x0 <= last.x1 + 0.03 * width) Object.assign(last, { x1: Math.max(last.x1, b.x1), y0: Math.min(last.y0, b.y0), y1: Math.max(last.y1, b.y1), n: last.n + 1 });
    else cols.push({ ...b, n: 1 });
  }
  const kept = cols.filter((c) => c.n >= 2);
  return kept.length >= 2 && kept.length <= 6 ? kept.map(({ x0, x1, y0, y1 }) => ({ x0, x1, y0, y1 })) : [];
}

type TessLine = { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } };
/** A wine list, line by line with where each line is: the label reader for Latin letters (1800 px on the long
 * side, menus have small print) and, with `hebrew`, the Hebrew reader too. Lines without letters are dropped. */
type ListLine = { text: string; box: [number, number][] };
export async function readListLines(photo: Blob, hebrewToo: boolean, onProgress: Progress = () => {}, receipt = false): Promise<{ latin: ListLine[]; hebrew: ListLine[] }> {
  const bmp = await createImageBitmap(photo, { imageOrientation: "from-image" });
  const s = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * s));
  c.height = Math.max(1, Math.round(bmp.height * s));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  onProgress("reading", 0.1);
  const latin = (await readPicture(g.getImageData(0, 0, c.width, c.height)).catch(() => []))
    // A receipt keeps lines of figures too: barcodes and prices, which the Hebrew reader can't read.
    .filter((l) => (/\p{L}{2,}/u.test(l.text) || (receipt && /\d{8,}|\d[.,]\d\d/.test(l.text))) && !/[\u3000-\u9fff\uac00-\ud7af]/.test(l.text))
    .map((l) => ({ text: l.text, box: l.box }));
  if (!hebrewToo) return { latin, hebrew: [] };
  onProgress("reading", 0.5);
  report = onProgress;
  try {
    const w = await getHebrewWorker();
    // A receipt is one column of whole lines: read as a page (the labels' sparse mode splits each line up).
    if (receipt) await w.setParameters({ tessedit_pageseg_mode: "3" as never });
    const { data } = await w.recognize(c, {}, { blocks: true }).finally(() => receipt && w.setParameters({ tessedit_pageseg_mode: "11" as never }));
    const lines: TessLine[] = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines as unknown as TessLine[]));
    // Clear Hebrew lines only: the Hebrew reader turns Latin print into Hebrew-looking noise.
    const clear = (l: TessLine & { confidence?: number }) => (l.confidence ?? 0) >= 65
      && (l.text.match(/[\u05d0-\u05ea]/g) ?? []).length >= 0.6 * (l.text.match(/\p{L}/gu) ?? []).length;
    const he = lines.filter((l) => HEBREW_WORD.test(l.text) && clear(l)).map((l) => ({
      text: l.text.trim(),
      box: [[l.bbox.x0, l.bbox.y0], [l.bbox.x1, l.bbox.y0], [l.bbox.x1, l.bbox.y1], [l.bbox.x0, l.bbox.y1]] as [number, number][],
    }));
    // and none where an English line was read: that is the Hebrew reader misreading English print
    const span = (b: [number, number][]) => ({ x0: Math.min(...b.map((p) => p[0])), x1: Math.max(...b.map((p) => p[0])), y0: Math.min(...b.map((p) => p[1])), y1: Math.max(...b.map((p) => p[1])) });
    const over = (a: [number, number][], b: [number, number][]) => {
      const p = span(a), q = span(b);
      const w = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), h = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0);
      return w > 0 && h > 0 && (w * h) / Math.max(1, (p.x1 - p.x0) * (p.y1 - p.y0)) > 0.3;
    };
    // (on a receipt, only real English words count: the Latin reader turns Hebrew print into "71n27")
    const english = receipt ? /[A-Za-z]{3,}/ : /\p{L}{2,}/u;
    return { latin, hebrew: he.filter((h) => !latin.some((l) => english.test(l.text) && over(h.box, l.box))) };
  } catch {
    return { latin, hebrew: [] };
  } finally {
    report = () => {};
  }
}
