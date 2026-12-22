import { tk } from "./i18n";
// Does a bottle fill the outline on the camera screen? A quick check on a small grey picture of
// the outline's area (the outline's own 200 × 520 box, at half size: 100 × 260 pixels):
//  - the bottle's two sides: a strong left-right change in brightness close to each side of the
//    outline, on most rows of the body;
//  - a label: printed detail (spread of brightness) in the bracketed label space.
export const FIT_W = 100, FIT_H = 260;

const BODY = { top: 95, bottom: 245 }; // body rows (half of 190..490)
const SIDES = [17, 83]; // body sides (half of 35 and 165: a 750 ml Bordeaux bottle)
const WINDOW = 6; // how far from the outline a side may be, in pixels (12 in the outline's units)
const EDGE = 20; // brightness step that counts as a side (0-255)
const LABEL = { x0: 25, x1: 75, y0: 142, y1: 224 }; // inside the label space (half of 47..153, 280..450)

export type Fit = { left: number; right: number; label: number; ok: boolean; hint: string };

/** grey: FIT_W × FIT_H brightness values, 0-255, row by row. */
export function bottleFit(grey: ArrayLike<number>): Fit {
  const at = (x: number, y: number) => grey[y * FIT_W + x];
  const side = (cx: number) => {
    let hits = 0, rows = 0;
    for (let y = BODY.top; y <= BODY.bottom; y += 2) {
      rows++;
      let best = 0;
      for (let x = Math.max(1, cx - WINDOW); x <= Math.min(FIT_W - 2, cx + WINDOW); x++) {
        // average three rows to ignore noise
        const g = Math.abs(at(x + 1, y) - at(x - 1, y)) + Math.abs(at(x + 1, y + 1) - at(x - 1, y + 1)) + Math.abs(at(x + 1, y - 1) - at(x - 1, y - 1));
        if (g / 3 > best) best = g / 3;
      }
      if (best >= EDGE) hits++;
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
  const sidesOk = left >= 0.6 && right >= 0.6;
  const labelOk = label >= 18;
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
