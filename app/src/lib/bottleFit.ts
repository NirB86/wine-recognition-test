import { tk } from "./i18n";
// Does a bottle fill the outline on the camera screen? A quick check on a small grey picture of
// the outline's area (the outline's own 200 × 520 box, at half size: 100 × 260 pixels):
//  - the bottle's two sides: a strong left-right change in brightness close to each side of the
//    outline, on most rows of the body;
//  - a label: printed detail (spread of brightness) in the bracketed label space.
export const FIT_W = 100, FIT_H = 260;

const BODY = { top: 95, bottom: 245 }; // body rows (half of 190..490)
const SIDES = [17, 83]; // body sides (half of 35 and 165: a 750 ml Bordeaux bottle)
const WINDOW = 10; // how far from the outline a side may be, in pixels (20 in the outline's units): nearer or farther is fine
const LINE = 1; // how far a side may move from one row to the next (2 rows apart), in pixels
const EDGE = 10; // brightness step that counts as a side (0-255): low, for dark bottles on dark tables
const LABEL = { x0: 25, x1: 75, y0: 142, y1: 224 }; // inside the label space (half of 47..153, 280..450)

export type Fit = { left: number; right: number; label: number; ok: boolean; hint: string };

/** grey: FIT_W × FIT_H brightness values, 0-255, row by row. */
export function bottleFit(grey: ArrayLike<number>): Fit {
  const at = (x: number, y: number) => grey[y * FIT_W + x];
  // A side: on each body row, the strongest left-right step near the outline; it counts when the
  // step is strong enough and carries on from the row above (a bottle's side is a long line; texture
  // such as a wall, wood or fruit puts its steps all over the place).
  const side = (cx: number) => {
    let rows = 0, hits = 0, prev = -1;
    for (let y = BODY.top; y <= BODY.bottom; y += 2) {
      rows++;
      let best = 0, bx = -1;
      for (let x = Math.max(1, cx - WINDOW); x <= Math.min(FIT_W - 2, cx + WINDOW); x++) {
        // average three rows to ignore noise
        const g = Math.abs(at(x + 1, y) - at(x - 1, y)) + Math.abs(at(x + 1, y + 1) - at(x - 1, y + 1)) + Math.abs(at(x + 1, y - 1) - at(x - 1, y - 1));
        if (g / 3 > best) { best = g / 3; bx = x; }
      }
      // continuous with the row above: a side may lean (a tilted phone), texture jumps about
      if (best >= EDGE && prev >= 0 && Math.abs(bx - prev) <= LINE) hits++;
      prev = best >= EDGE ? bx : -1;
    }
    return hits / rows;
  };
  let sum = 0, sq = 0, n = 0;
  for (let y = LABEL.y0; y < LABEL.y1; y++)
    for (let x = LABEL.x0; x < LABEL.x1; x++) {
      const v = at(x, y);
      sum += v; sq += v * v; n++;
    }
  const mean = sum / n;
  const label = Math.sqrt(Math.max(0, sq / n - mean * mean));
  const left = side(SIDES[0]), right = side(SIDES[1]);
  // Both sides on most rows; or one clear side when the label is clearly there (the other side can
  // vanish into a dark background). The label is what gets read, so it is the one thing required.
  const labelOk = label >= 14;
  const sidesOk = (left >= 0.45 && right >= 0.45) || (label >= 22 && Math.max(left, right) >= 0.6);
  const ok = sidesOk && labelOk;
  const hint = ok ? tk("Hold still…")
    : labelOk ? tk("Line the bottle's sides up with the outline")
        : tk("Fit the bottle in the outline, label in the brackets");
  return { left, right, label, ok, hint };
}

/** Brightness from RGBA pixels. */
export function toGrey(rgba: Uint8ClampedArray): Uint8Array {
  const g = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < g.length; i++) g[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
  return g;
}
