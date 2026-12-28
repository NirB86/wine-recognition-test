// Before the camera takes the photo by itself: is the phone still, and is the label in focus?
// Both are judged on small grey pictures taken a few times a second.

/** How much the picture moved between two looks: the mean brightness change, 0-255. */
export function motion(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length || !a.length) return 255;
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / a.length;
}

/** Sharpness: the spread of the Laplacian (edges are crisp in focus, smeared when not). */
export function sharpness(g: ArrayLike<number>, w: number, h: number): number {
  let sum = 0, sq = 0, n = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
      sum += l; sq += l * l; n++;
    }
  const m = sum / n;
  return n ? sq / n - m * m : 0;
}

export const STEADY = {
  still: 7, // mean change per look below this: the phone is held still
  peak: 0.75, // in focus: at least this share of the sharpest look of the last few seconds…
  floor: 40, // …and at least this sharp at all (a smooth blank label is never "sharp")
  blurryMs: 2500, // blurry this long: probably too close for the camera to focus
  memoryMs: 3000, // how long the sharpest look is remembered
};

/** Remembers the sharpest recent look; says whether this one is as good. */
export function focusJudge() {
  let best = 0, bestAt = 0, blurSince = 0;
  return (s: number, now = Date.now()): { sharp: boolean; tooClose: boolean } => {
    if (now - bestAt > STEADY.memoryMs) best *= 0.8; // let an old peak fade
    if (s >= best) { best = s; bestAt = now; }
    const sharp = s >= STEADY.floor && s >= best * STEADY.peak;
    if (sharp) blurSince = 0; else blurSince ||= now;
    return { sharp, tooClose: !!blurSince && now - blurSince > STEADY.blurryMs };
  };
}
