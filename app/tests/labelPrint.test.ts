import { describe, expect, it } from "vitest";
import { likeness, lookAlike, printOf, queryOf } from "../src/lib/labelPrint";

// A synthetic label: coloured stripes and a block, w x h RGBA.
function label(seed: number, w = 120, h = 160, light = 1, shift = 0) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = x + shift, i = (y * w + x) * 4;
      const band = Math.floor((y * (3 + (seed % 4))) / h) % 2, block = sx > w * (0.2 + (seed % 3) * 0.15) && sx < w * 0.7 && y > h * 0.4 && y < h * (0.55 + (seed % 2) * 0.2);
      const [r, g, b] = block ? [200 - seed * 30, 40 + seed * 40, 60] : band ? [240, 230, 210] : [30 + seed * 20, 30, 80 + seed * 15];
      px[i] = r * light; px[i + 1] = g * light; px[i + 2] = b * light; px[i + 3] = 255;
    }
  return { px, w, h };
}

describe("label pictures", () => {
  it("finds the same label in a dimmer, slightly moved photo", () => {
    const saved = Object.fromEntries([0, 1, 2, 3].map((s) => { const l = label(s); return [`x:${s}`, [printOf(l.px, l.w, l.h)]]; }));
    const again = label(2, 120, 160, 0.75, 3);
    expect(lookAlike(queryOf(again.px, again.w, again.h), saved)?.key).toBe("x:2");
  });
  it("finds nothing when no saved label looks like it", () => {
    const l = label(1);
    const other = label(3);
    expect(lookAlike(queryOf(other.px, other.w, other.h), { "x:1": [printOf(l.px, l.w, l.h)] })).toBeNull();
    expect(likeness(queryOf(l.px, l.w, l.h), printOf(l.px, l.w, l.h))).toBeGreaterThan(0.9);
  });
});
