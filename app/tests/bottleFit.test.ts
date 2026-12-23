import { describe, expect, it } from "vitest";
import { bottleFit, FIT_H, FIT_W } from "../src/lib/bottleFit";

// A grey picture of the outline's area: light background, dark bottle body from x0 to x1, a printed label.
function picture(x0: number, x1: number, label = true, bg = 210, body = 40): Uint8Array {
  const g = new Uint8Array(FIT_W * FIT_H).fill(bg);
  for (let y = 90; y < FIT_H; y++) for (let x = x0; x < x1; x++) g[y * FIT_W + x] = body;
  // the label wraps the body, as on a real bottle
  if (label) for (let y = 140; y < 225; y++) for (let x = x0; x < x1; x++) g[y * FIT_W + x] = y % 6 < 2 ? 60 : 235; // lines of text
  return g;
}

describe("bottleFit", () => {
  it("is green when the bottle's sides sit on the outline and a label is in the brackets", () => {
    expect(bottleFit(picture(17, 83)).ok).toBe(true);
  });
  it("is green a little nearer or farther than the outline", () => {
    expect(bottleFit(picture(8, 92)).ok).toBe(true);
    expect(bottleFit(picture(24, 76)).ok).toBe(true);
  });
  it("is green for a dark bottle on a dark table, with faint sides", () => {
    expect(bottleFit(picture(17, 83, true, 55, 40)).ok).toBe(true);
  });
  it("is green with one side lost in the background, when the label is clear", () => {
    const g = picture(17, 83, true, 210, 40);
    for (let y = 90; y < FIT_H; y++) for (let x = 0; x < 17; x++) g[y * FIT_W + x] = 40; // left side blends in
    expect(bottleFit(g).ok).toBe(true);
  });
  it("is not green when the bottle is off to one side", () => {
    expect(bottleFit(picture(35, 100)).ok).toBe(false);
  });
  it("is not green when the bottle is too small", () => {
    expect(bottleFit(picture(30, 70)).ok).toBe(false);
  });
  it("is not green with no label in the brackets", () => {
    expect(bottleFit(picture(17, 83, false)).ok).toBe(false);
  });
  it("is not green on a plain wall", () => {
    expect(bottleFit(new Uint8Array(FIT_W * FIT_H).fill(128)).ok).toBe(false);
  });
});
