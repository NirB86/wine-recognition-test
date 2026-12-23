import { describe, expect, it } from "vitest";
import { evenLight } from "../src/lib/ocr";

// A label lit unevenly: background from grey (150) at the top to white (250) at the bottom, with a dark
// letter stroke near the top and another near the bottom. A single cutoff would keep the grey part black.
function label(w: number, h: number, ink: (r: number, c: number) => boolean, fg: number, bg: (r: number) => number) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const v = ink(r, c) ? fg : bg(r);
    px.set([v, v, v, 255], (r * w + c) * 4);
  }
  return px;
}
const at = (px: Uint8ClampedArray, w: number, r: number, c: number) => px[(r * w + c) * 4];

describe("evening out the light", () => {
  const w = 120, h = 160;
  const stroke = (r: number, c: number) => c >= 50 && c < 56 && ((r >= 20 && r < 40) || (r >= 120 && r < 140));
  it("keeps dark letters and drops a background that fades", () => {
    const px = label(w, h, stroke, 30, (r) => 150 + (100 * r) / h);
    evenLight(px, w, h);
    expect(at(px, w, 30, 52)).toBe(0); // letter near the dark end
    expect(at(px, w, 130, 52)).toBe(0); // letter near the light end
    expect(at(px, w, 10, 100)).toBe(255); // grey background
    expect(at(px, w, 150, 100)).toBe(255);
  });
  it("turns light letters on a dark label into black on white", () => {
    const px = label(w, h, stroke, 230, () => 40);
    evenLight(px, w, h);
    expect(at(px, w, 30, 52)).toBe(0);
    expect(at(px, w, 10, 100)).toBe(255);
  });
});
