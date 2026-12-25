import { describe, expect, it } from "vitest";
import { groupsOf, layoutSky, sizeOf, tintOf, SOON, type SkyIn } from "../src/lib/sky";

const W = (key: string, people = "", place = "", type = "Red", rating: number | null = 4): SkyIn => ({ key, name: key, type, rating, people, place });

describe("your sky", () => {
  it("joins wines tasted with the same people, then the same place", () => {
    const g = groupsOf([W("a", "Dana"), W("b", " dana "), W("c", "Dana"), W("d", "", "Golan"), W("e", "", "golan"), W("f", "Ron"), W("g", "", "Tuscany")]);
    expect(g).toEqual([
      { label: "Dana", kind: "people", keys: ["a", "b", "c"] },
      { label: "Golan", kind: "place", keys: ["d", "e"] },
    ]);
  });
  it("does not put a wine in two constellations", () => {
    const g = groupsOf([W("a", "Dana", "Golan"), W("b", "Dana"), W("c", "", "Golan")]);
    expect(g.map((x) => x.keys)).toEqual([["a", "b"]]);
  });
  it("brighter for wines you loved, tinted by colour", () => {
    expect(sizeOf(5)).toBeGreaterThan(sizeOf(3));
    expect(tintOf("White")).not.toBe(tintOf("Red"));
    expect(tintOf("Rosé")).toBe("#ffc8e0");
  });
  it("keeps every star on screen, apart, and the same each time", () => {
    const wines = Array.from({ length: 30 }, (_, i) => W("w" + i, i < 4 ? "Dana" : i < 7 ? "" : "", i >= 4 && i < 7 ? "Golan" : ""));
    const a = layoutSky(wines), b = layoutSky(wines);
    expect(a).toEqual(b);
    expect(a.stars).toHaveLength(30);
    for (const s of a.stars) {
      expect(s.x).toBeGreaterThan(0.03); expect(s.x).toBeLessThan(0.97);
      expect(s.y).toBeGreaterThan(0.03); expect(s.y).toBeLessThan(0.97);
      expect(Math.hypot((s.x - SOON[0]) * 0.72, s.y - SOON[1])).toBeGreaterThan(0.06);
    }
    let close = 0;
    for (let i = 0; i < a.stars.length; i++) for (let j = i + 1; j < a.stars.length; j++)
      if (Math.hypot((a.stars[i].x - a.stars[j].x) * 0.72, a.stars[i].y - a.stars[j].y) < 0.04) close++;
    expect(close).toBe(0);
    expect(a.groups.map((g) => g.label)).toEqual(["Dana", "Golan"]);
  });
});
