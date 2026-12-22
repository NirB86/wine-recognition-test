import { describe, expect, it } from "vitest";
import { bottleFit, FIT_H, FIT_W } from "../src/lib/bottleFit";

// A grey picture of the outline's area: light background, dark bottle body from x0 to x1, a printed label.
function picture(x0: number, x1: number, label = true): Uint8Array {
  const g = new Uint8Array(FIT_W * FIT_H).fill(210);
  for (let y = 90; y < FIT_H; y++) for (let x = x0; x < x1; x++) g[y * FIT_W + x] = 40;
  if (label) for (let y = 140; y < 225; y++) for (let x = 24; x < 76; x++) g[y * FIT_W + x] = (x + y) % 6 < 2 ? 60 : 235;
  return g;
}

describe("bottleFit", () => {
  it("is green when the bottle's sides sit on the outline and a label is in the brackets", () => {
    expect(bottleFit(picture(17, 83)).ok).toBe(true);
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
