// The free fallback when Claude can't read a label (no key, not signed in, offline): a text reader
// that runs on the phone. It reads words, not meaning. On the 100 test labels, reading each picture twice
// (as is, and in contrast-stretched grey) and dropping noise words finds the right wine first 50 times in
// 100, and in the top 5 62 times (reports/20261222-reader). Its files are served from public/ocr.
import type { Worker } from "tesseract.js";
import { labelWords, yearIn } from "./text";
import type { LabelReading } from "./types";

import { tr } from "./i18n";
let worker: Promise<Worker> | null = null;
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

type Words = [string, number][];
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
      rej(new Error(tr("Couldn't read the label on this phone in time. Type the name instead, or try a closer photo.")));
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
  try {
    const run = async () => {
      let r = await readAll(await readerPictures(label ?? photo, 1200, enlarge));
      if (label && usable(r.words) < 3) {
        const whole = await readAll(await readerPictures(photo, 1600, enlarge));
        r = { text: `${r.text} ${whole.text}`, words: [...r.words, ...whole.words] };
      }
      return r;
    };
    const { text, words } = await Promise.race([run(), timeout]);
    // Each picture is read twice, so show each word once.
    const seen = new Set<string>();
    const shown = labelWords(text).split(" ").filter((w) => !seen.has(w.toLowerCase()) && seen.add(w.toLowerCase())).join(" ");
    if (!shown) throw new Error(tr("Couldn't read any words on this photo. Type the name instead."));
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
