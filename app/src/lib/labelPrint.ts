// Recognising a label seen before from the picture itself, on the phone. For each label you confirmed
// a small fingerprint is kept: a 16x16 thumbnail of the label's light and dark (normalised, so a new
// photo's brighter or dimmer light doesn't matter) and of its colours. A new photo is compared at a few
// framings and small shifts, as a second photo of the same bottle is never framed quite the same.
// Words still decide most scans; this finds the bottle you have photographed before.
// Tested on simulated re-photos of the 100 test labels (reports/20261224-recognition-free).

/** Fingerprint: luma (z-scored), and two colour differences, 16x16 each, as small integers. */
export interface LabelPrint { l: number[]; a: number[]; b: number[] }

const N = 16;
/** Framings tried for a new photo (share of each side kept, around the centre); saved prints use 0.8. */
export const FRAMINGS = [0.66, 0.73, 0.8, 0.88, 0.96];

function grid(px: ArrayLike<number>, w: number, h: number, keep: number): Float32Array {
  const out = new Float32Array(N * N * 3), cnt = new Float32Array(N * N);
  const x0 = Math.floor((w * (1 - keep)) / 2), y0 = Math.floor((h * (1 - keep)) / 2);
  const cw = Math.max(1, Math.floor(w * keep)), ch = Math.max(1, Math.floor(h * keep));
  for (let y = 0; y < ch; y++) {
    const ty = Math.min(N - 1, Math.floor((y * N) / ch));
    for (let x = 0; x < cw; x++) {
      const tx = Math.min(N - 1, Math.floor((x * N) / cw));
      const i = ((y0 + y) * w + x0 + x) * 4, o = ty * N + tx;
      out[o * 3] += px[i]; out[o * 3 + 1] += px[i + 1]; out[o * 3 + 2] += px[i + 2];
      cnt[o]++;
    }
  }
  for (let o = 0; o < N * N; o++) {
    const c = cnt[o] || 1;
    out[o * 3] /= c; out[o * 3 + 1] /= c; out[o * 3 + 2] /= c;
  }
  return out;
}

/** The fingerprint of RGBA pixels (canvas getImageData, or a decoded file in tests), framed at `keep`. */
export function printOf(px: ArrayLike<number>, w: number, h: number, keep = 0.8): LabelPrint {
  const t = grid(px, w, h, keep);
  const L: number[] = [], A: number[] = [], B: number[] = [];
  for (let o = 0; o < N * N; o++) {
    const r = t[o * 3], g = t[o * 3 + 1], b = t[o * 3 + 2];
    L.push(0.299 * r + 0.587 * g + 0.114 * b);
    A.push(r - g);
    B.push(b - (r + g) / 2);
  }
  const mean = (xs: number[]) => xs.reduce((s, v) => s + v, 0) / xs.length;
  const ml = mean(L), sd = Math.sqrt(mean(L.map((v) => (v - ml) ** 2))) || 1;
  const ma = mean(A), mb = mean(B);
  const q = (v: number) => Math.max(-127, Math.min(127, Math.round(v)));
  return { l: L.map((v) => q(((v - ml) / sd) * 40)), a: A.map((v) => q(v - ma)), b: B.map((v) => q(v - mb)) };
}

/** Prints of a new photo at each framing in FRAMINGS. */
export const queryOf = (px: ArrayLike<number>, w: number, h: number) => FRAMINGS.map((k) => printOf(px, w, h, k));

function shapes(a: number[], b: number[], dx: number, dy: number): number {
  let s = 0, k = 0;
  for (let y = Math.max(0, dy); y < Math.min(N, N + dy); y++)
    for (let x = Math.max(0, dx); x < Math.min(N, N + dx); x++) { s += a[y * N + x] * b[(y - dy) * N + x - dx]; k++; }
  return s / k / 1600; // 40 * 40: back to a correlation, about -1 to 1
}

function colours(p: LabelPrint, q: LabelPrint): number {
  let s = 0;
  for (let o = 0; o < N * N; o++) s += Math.abs(p.a[o] - q.a[o]) + Math.abs(p.b[o] - q.b[o]);
  return s / (N * N) / 64;
}

/** How alike a new photo (its prints at each framing) and a saved label look: about -1 to 1. */
export function likeness(photo: LabelPrint[], saved: LabelPrint): number {
  let shape = -1, colour = Infinity;
  for (const p of photo) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) shape = Math.max(shape, shapes(p.l, saved.l, dx, dy));
    colour = Math.min(colour, colours(p, saved));
  }
  return shape - 0.5 * colour;
}

/** wine key -> prints of its label (one per confirmed scan, a few at most). */
export type Prints = Record<string, LabelPrint[]>;

/** Seen before: likeness at least SURE, and clearly ahead of the next wine's (MARGIN). */
export const SURE = 0.75, MARGIN = 0.1;

export function lookAlike(photo: LabelPrint[], all: Prints, min = SURE, margin = MARGIN): { key: string; like: number } | null {
  let best: { key: string; like: number } | null = null, second = -1;
  for (const [key, ps] of Object.entries(all)) {
    const like = Math.max(...ps.map((p) => likeness(photo, p)));
    if (!best || like > best.like) { if (best) second = best.like; best = { key, like }; }
    else if (like > second) second = like;
  }
  return best && best.like >= min && best.like - second >= margin ? best : null;
}
