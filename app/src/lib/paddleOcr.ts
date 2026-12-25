// The label reader: PaddleOCR's PP-OCRv3 models (Apache License 2.0), run with ONNX Runtime. Two steps:
// find the lines of text (a map of "text here" scores), then read each line, straightened. On 148 real
// phone photos of wine (Open Food Facts) it found the right wine first 52 times, where the older reader
// (Tesseract) found it 24 times: it reads script and stylised lettering ("Altos", "Heida").
// The steps and numbers follow RapidOCR (Apache License 2.0), the version measured.
// No browser code here: the screen gives it pixels and a way to run a model (lib/ocr.ts), the tests Node.

/** RGBA pixels, as in ImageData. */
export interface Pixels { data: Uint8ClampedArray | Uint8Array; width: number; height: number }
/** Run one of the two models on a [n, 3, h, w] input; returns the first output and its shape. */
export type RunModel = (model: "det" | "rec", input: Float32Array, dims: number[]) => Promise<{ data: Float32Array; dims: readonly number[] }>;
export interface Line { text: string; score: number; box: [number, number][] }

const DET = { minSide: 736, thresh: 0.3, boxThresh: 0.5, unclip: 1.6, minSize: 3, maxCandidates: 1000 };
const REC = { height: 48, width: 320, batch: 6, minScore: 0.5 };

/** Bilinear sample of one channel at (x, y), edges repeated. */
function sample(p: Pixels, x: number, y: number, c: number): number {
  const { data, width: w, height: h } = p;
  x = Math.min(Math.max(x, 0), w - 1);
  y = Math.min(Math.max(y, 0), h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, w - 1), y1 = Math.min(y0 + 1, h - 1);
  const fx = x - x0, fy = y - y0;
  const a = data[(y0 * w + x0) * 4 + c], b = data[(y0 * w + x1) * 4 + c];
  const d = data[(y1 * w + x0) * 4 + c], e = data[(y1 * w + x1) * 4 + c];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy;
}

/** The picture as the line finder wants it: short side at least 736, both sides multiples of 32. */
export function detInput(p: Pixels): { input: Float32Array; w: number; h: number } {
  const ratio = Math.min(p.width, p.height) < DET.minSide ? DET.minSide / Math.min(p.width, p.height) : 1;
  const w = Math.max(32, Math.round(Math.trunc(p.width * ratio) / 32) * 32);
  const h = Math.max(32, Math.round(Math.trunc(p.height * ratio) / 32) * 32);
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  const input = new Float32Array(3 * w * h);
  const sx = p.width / w, sy = p.height / h;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 3; c++)
        input[c * w * h + y * w + x] = (sample(p, (x + 0.5) * sx - 0.5, (y + 0.5) * sy - 0.5, c) / 255 - mean[c]) / std[c];
  return { input, w, h };
}

type Pt = [number, number];
const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hull(pts: Pt[]): Pt[] {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const lo: Pt[] = [], hi: Pt[] = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}

/** The smallest rectangle around the points, any angle: centre, unit axes, half sizes. */
export function minAreaRect(pts: Pt[]) {
  const h = hull(pts.slice());
  let best = { area: Infinity, cx: 0, cy: 0, ux: [1, 0] as Pt, uy: [0, 1] as Pt, hw: 0, hh: 0 };
  const edges = h.length < 2 ? 1 : h.length;
  for (let i = 0; i < edges; i++) {
    const a = h[i] ?? pts[0], b = h[(i + 1) % h.length] ?? pts[0];
    let ex = b[0] - a[0], ey = b[1] - a[1];
    const len = Math.hypot(ex, ey) || 1;
    ex /= len; ey /= len;
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const p of h.length ? h : pts) {
      const u = p[0] * ex + p[1] * ey, v = -p[0] * ey + p[1] * ex;
      minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (area < best.area) {
      const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2;
      best = { area, cx: cu * ex - cv * ey, cy: cu * ey + cv * ex, ux: [ex, ey], uy: [-ey, ex], hw: (maxU - minU) / 2, hh: (maxV - minV) / 2 };
    }
  }
  // Long side along x where it reads: make ux point right (and the box's x axis the longer side for flat lines).
  if (best.ux[0] < 0 || (best.ux[0] === 0 && best.ux[1] < 0)) { best.ux = [-best.ux[0], -best.ux[1]]; best.uy = [-best.uy[0], -best.uy[1]]; }
  if (best.uy[1] < 0) best.uy = [-best.uy[0], -best.uy[1]];
  return best;
}

/** Corners top-left, top-right, bottom-right, bottom-left. */
function corners(r: ReturnType<typeof minAreaRect>, hw: number, hh: number): Pt[] {
  const at = (su: number, sv: number): Pt => [r.cx + su * hw * r.ux[0] + sv * hh * r.uy[0], r.cy + su * hw * r.ux[1] + sv * hh * r.uy[1]];
  const pts = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
  // Order as RapidOCR does: two leftmost (top first), then two rightmost (top first).
  const xs = pts.slice().sort((a, b) => a[0] - b[0]);
  const [tl, bl] = xs.slice(0, 2).sort((a, b) => a[1] - b[1]);
  const [tr, br] = xs.slice(2).sort((a, b) => a[1] - b[1]);
  return [tl, tr, br, bl];
}

/** Lines of text from the line finder's map ([1, 1, h, w]), as boxes in the picture's own pixels. */
export function boxesFrom(pred: Float32Array, w: number, h: number, destW: number, destH: number): Pt[][] {
  // Above the threshold, then widened by one pixel up and left (a 2x2 dilation).
  const on = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      on[i] = pred[i] > DET.thresh || (x > 0 && pred[i - 1] > DET.thresh) || (y > 0 && pred[i - w] > DET.thresh) || (x > 0 && y > 0 && pred[i - w - 1] > DET.thresh) ? 1 : 0;
    }
  const label = new Int32Array(w * h);
  const boxes: Pt[][] = [];
  let n = 0;
  const stack: number[] = [];
  for (let s = 0; s < w * h && n < DET.maxCandidates; s++) {
    if (!on[s] || label[s]) continue;
    n++;
    label[s] = n;
    stack.push(s);
    const edge: Pt[] = [];
    let sum = 0, count = 0;
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w, y = (i - x) / w;
      sum += pred[i]; count++;
      let border = false;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) { border = true; continue; }
          const j = ny * w + nx;
          if (!on[j]) { border = true; continue; }
          if (!label[j]) { label[j] = n; stack.push(j); }
        }
      if (border) edge.push([x, y]);
    }
    const r = minAreaRect(edge);
    if (Math.min(r.hw, r.hh) * 2 < DET.minSize) continue;
    if (sum / count < DET.boxThresh) continue; // how sure the map is about this line
    // Grow the box (RapidOCR's unclip): by area x 1.6 / perimeter on every side.
    const W = r.hw * 2, H = r.hh * 2;
    const d = (W * H * DET.unclip) / (2 * (W + H));
    if (Math.min(W, H) + 2 * d < DET.minSize + 2) continue;
    const box = corners(r, r.hw + d, r.hh + d).map(([x, y]) => [
      Math.min(Math.max(Math.round((x / w) * destW), 0), destW), Math.min(Math.max(Math.round((y / h) * destH), 0), destH)] as Pt);
    const bw = Math.hypot(box[0][0] - box[1][0], box[0][1] - box[1][1]), bh = Math.hypot(box[0][0] - box[3][0], box[0][1] - box[3][1]);
    if (bw <= 3 || bh <= 3) continue;
    boxes.push(box);
  }
  // Top to bottom, then left to right on the same line.
  boxes.sort((a, b) => a[0][1] - b[0][1] || a[0][0] - b[0][0]);
  for (let i = 0; i < boxes.length - 1; i++)
    for (let j = i; j >= 0 && Math.abs(boxes[j + 1][0][1] - boxes[j][0][1]) < 10 && boxes[j + 1][0][0] < boxes[j][0][0]; j--)
      [boxes[j], boxes[j + 1]] = [boxes[j + 1], boxes[j]];
  return boxes;
}

/** One line cut out straight. A tall, narrow cut (lettering running down) is turned to read across. */
export function cropLine(p: Pixels, box: Pt[]): Pixels {
  const [tl, tr, , bl] = box;
  const W = Math.max(1, Math.trunc(Math.max(Math.hypot(tr[0] - tl[0], tr[1] - tl[1]), Math.hypot(box[2][0] - bl[0], box[2][1] - bl[1]))));
  const H = Math.max(1, Math.trunc(Math.max(Math.hypot(bl[0] - tl[0], bl[1] - tl[1]), Math.hypot(box[2][0] - tr[0], box[2][1] - tr[1]))));
  const ux = [(tr[0] - tl[0]) / W, (tr[1] - tl[1]) / W], uy = [(bl[0] - tl[0]) / H, (bl[1] - tl[1]) / H];
  const turn = H / W >= 1.5;
  const ow = turn ? H : W, oh = turn ? W : H;
  const data = new Uint8ClampedArray(ow * oh * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const sx = tl[0] + (x + 0.5) * ux[0] + (y + 0.5) * uy[0] - 0.5, sy = tl[1] + (x + 0.5) * ux[1] + (y + 0.5) * uy[1] - 0.5;
      // np.rot90: counter-clockwise, so (x, y) goes to (y, W - 1 - x).
      const o = turn ? ((W - 1 - x) * ow + y) * 4 : (y * ow + x) * 4;
      for (let c = 0; c < 3; c++) data[o + c] = sample(p, sx, sy, c);
      data[o + 3] = 255;
    }
  return { data, width: ow, height: oh };
}

/** A batch of lines for the reader: 48 high, as wide as the widest (at least 320), padded with zeros. */
function recBatch(lines: Pixels[]): { input: Float32Array; dims: number[] } {
  const { height: H } = REC;
  const maxRatio = Math.max(REC.width / H, ...lines.map((l) => l.width / l.height));
  const W = Math.trunc(H * maxRatio);
  const input = new Float32Array(lines.length * 3 * H * W);
  lines.forEach((l, n) => {
    const rw = Math.min(W, Math.ceil(H * (l.width / l.height)));
    const sx = l.width / rw, sy = l.height / H;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < rw; x++)
        for (let c = 0; c < 3; c++)
          input[((n * 3 + c) * H + y) * W + x] = (sample(l, (x + 0.5) * sx - 0.5, (y + 0.5) * sy - 0.5, c) / 255 - 0.5) / 0.5;
  });
  return { input, dims: [lines.length, 3, H, W] };
}

/** CTC: the likeliest character at each step, repeats and blanks dropped; the score is their mean. */
export function decode(out: Float32Array, dims: readonly number[], chars: string[]): { text: string; score: number }[] {
  const [n, steps, classes] = dims;
  const res: { text: string; score: number }[] = [];
  for (let b = 0; b < n; b++) {
    let text = "", sum = 0, count = 0, prev = -1;
    for (let t = 0; t < steps; t++) {
      const o = (b * steps + t) * classes;
      let best = 0, p = out[o];
      for (let k = 1; k < classes; k++) if (out[o + k] > p) { p = out[o + k]; best = k; }
      if (best !== 0 && best !== prev) { text += best === classes - 1 ? " " : chars[best - 1] ?? ""; sum += p; count++; }
      prev = best;
    }
    res.push({ text, score: count ? sum / count : 0 });
  }
  return res;
}

/** Read the picture: every line found, with how sure the reader is (0-1). */
export async function readLines(p: Pixels, run: RunModel, chars: string[], found?: { tall: number }): Promise<Line[]> {
  const det = detInput(p);
  const map = await run("det", det.input, [1, 3, det.h, det.w]);
  const boxes = boxesFrom(map.data, det.w, det.h, p.width, p.height);
  // Lines running up or down the picture, read or not: a sign the picture is on its side.
  if (found) found.tall = boxes.filter((b) => Math.hypot(b[3][0] - b[0][0], b[3][1] - b[0][1]) > 1.5 * Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1])).length;
  const crops = boxes.map((b) => cropLine(p, b));
  // Similar widths together, as RapidOCR batches them (less padding).
  const order = crops.map((c, i) => [c.width / c.height, i] as const).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const lines: (Line | null)[] = boxes.map(() => null);
  for (let s = 0; s < order.length; s += REC.batch) {
    const idx = order.slice(s, s + REC.batch);
    const { input, dims } = recBatch(idx.map((i) => crops[i]));
    const out = await run("rec", input, dims);
    decode(out.data, out.dims, chars).forEach((r, k) => (lines[idx[k]] = { ...r, box: boxes[idx[k]] }));
  }
  return lines.filter((l): l is Line => !!l && l.score >= REC.minScore && l.text.trim() !== "");
}

/** The lines as words with confidence 0-100, the shape the matcher takes. */
export const wordsOfLines = (lines: Line[]): [string, number][] =>
  lines.flatMap((l) => l.text.split(/\s+/).filter(Boolean).map((w) => [w, Math.round(l.score * 100)] as [string, number]));

/**
 * Where the text is, when it is only a small part of the picture (a whole bottle photographed from
 * afar): the box around the lines read, with a margin, in the picture's pixels. Null when the text
 * already fills a good part of it.
 */
export const AREA = { maxShare: 0.3 };
export function textArea(lines: Line[], width: number, height: number, maxShare = AREA.maxShare): { x: number; y: number; w: number; h: number } | null {
  if (!lines.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of lines) for (const [x, y] of l.box) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  // A margin of a fifth of the box on every side: the rest of the label, lettering the finder missed.
  const mx = (x1 - x0) * 0.2 + 8, my = (y1 - y0) * 0.2 + 8;
  x0 = Math.max(0, x0 - mx); y0 = Math.max(0, y0 - my); x1 = Math.min(width, x1 + mx); y1 = Math.min(height, y1 + my);
  if ((x1 - x0) * (y1 - y0) > maxShare * width * height) return null;
  return { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
}

/** A part of the picture. */
export function crop(p: Pixels, a: { x: number; y: number; w: number; h: number }): Pixels {
  const data = new Uint8ClampedArray(a.w * a.h * 4);
  for (let y = 0; y < a.h; y++) data.set(p.data.subarray(((a.y + y) * p.width + a.x) * 4, ((a.y + y) * p.width + a.x + a.w) * 4), y * a.w * 4);
  return { data, width: a.w, height: a.h };
}

/** The picture turned a quarter: clockwise (1) or counter-clockwise (-1). */
export function turn(p: Pixels, dir: 1 | -1): Pixels {
  const { width: w, height: h } = p;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const nx = dir > 0 ? h - 1 - y : y, ny = dir > 0 ? x : w - 1 - x;
      data.set(p.data.subarray((y * w + x) * 4, (y * w + x) * 4 + 4), (ny * h + nx) * 4);
    }
  return { data, width: h, height: w };
}

const usableWords = (lines: Line[]) => wordsOfLines(lines).filter(([t]) => /\p{L}{3,}/u.test(t)).length;

/**
 * Read a label photo: as it is; then, when the text sits in a small part of the picture (a bottle far
 * away), that part again, enlarged; and when under five words were read and some lines run up or down,
 * the picture turned a quarter each way (lettering running up the label, a bottle lying down). On the 148 real photos: right first
 * 59 -> 63, in the top 5 87 -> 92; the 100 catalogue labels unchanged.
 */
/** Turned reads of a label with enough words: only lines read at least this surely. */
export const TURNED = { on: true, minScore: 0.9 };

export async function readLabel(p: Pixels, run: RunModel, chars: string[]): Promise<Line[]> {
  const found = { tall: 0 };
  let lines = await readLines(p, run, chars, found);
  const area = textArea(lines, p.width, p.height);
  if (area) lines = [...lines, ...(await readLines(crop(p, area), run, chars))];
  // Only with lines running up or down: Hebrew labels also read few words, and turning doesn't help them.
  if (usableWords(lines) < 5 && found.tall > 0) {
    let best: Line[] = [];
    for (const dir of [1, -1] as const) {
      const got = await readLines(turn(p, dir), run, chars);
      if (usableWords(got) > usableWords(best)) best = got;
    }
    if (usableWords(best) > usableWords(lines)) lines = [...lines, ...best];
  } else if (TURNED.on && found.tall > 0) {
    // Enough words read, but some lettering runs up or down (a name printed sideways, "DADÁ"): read the
    // picture turned too, and keep only the lines read surely, with a word not read already.
    const have = new Set(wordsOfLines(lines).map(([t]) => t.toLowerCase()));
    for (const dir of [1, -1] as const) {
      const got = (await readLines(turn(p, dir), run, chars)).filter((l) => l.score >= TURNED.minScore &&
        l.text.split(/\s+/).some((t) => /\p{L}{4,}/u.test(t) && !have.has(t.toLowerCase())));
      lines = [...lines, ...got];
      for (const [t] of wordsOfLines(got)) have.add(t.toLowerCase());
    }
  }
  return lines;
}
