import { describe, expect, it } from "vitest";
import { GLASSES, POUR, fillRange, glassFor, liquid, outline, pourStep, stepOfRating } from "../src/lib/glass";

describe("the glass on Home", () => {
  it("fits the glass to the wine", () => {
    expect(glassFor("Red")).toBe("red");
    expect(glassFor("White")).toBe("white");
    expect(glassFor("Rosé")).toBe("rose");
    expect(glassFor("Sparkling")).toBe("sparkling");
    expect(glassFor("Dessert")).toBe("dessert");
    expect(glassFor("Dessert/Port")).toBe("dessert");
    expect(glassFor("Orange")).toBe("white");
    expect(glassFor("", ["Chardonnay"])).toBe("white");
  });
  it("draws the red bowl widest and the flute narrowest", () => {
    const rim = (k: keyof typeof GLASSES) => 110 - GLASSES[k].c[0];
    expect(rim("red")).toBeGreaterThan(rim("white"));
    expect(rim("sparkling")).toBeLessThan(rim("white"));
  });
  it("fills the bowl only below the surface", () => {
    const c = GLASSES.red.c, pts = outline(c), { top, bottom } = fillRange(c);
    const half = liquid(pts, (top + bottom) / 2);
    expect(half.body.startsWith("M")).toBe(true);
    expect(half.surface).not.toBe("");
    const ys = [...half.body.matchAll(/(-?\d+\.\d) (-?\d+\.\d)/g)].map((m) => Number(m[2]));
    expect(Math.min(...ys)).toBeGreaterThanOrEqual((top + bottom) / 2 - 0.2);
    expect(liquid(pts, bottom + 5).body).toBe(""); // empty
  });
  it("pours to the four answers of the first tasting question", () => {
    expect(POUR.map((p) => p.rating)).toEqual([1.5, 3, 4, 5]);
    expect(pourStep(0.05)).toBe(0);
    expect(pourStep(0.5)).toBe(1);
    expect(pourStep(0.8)).toBe(2);
    expect(pourStep(1)).toBe(3);
    expect(stepOfRating(4.5)).toBe(3);
    expect(stepOfRating(4)).toBe(2);
    expect(stepOfRating(null)).toBe(null);
  });
});
