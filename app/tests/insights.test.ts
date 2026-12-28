import { describe, expect, it } from "vitest";
import { tasteInsights } from "../src/lib/insights";

const w = (grapes: string[], country: string, ratings: number[]) => ({ grapes, country, type: "Red", ratings });

describe("taste profile in short", () => {
  it("names what you love, a new grape to try, what to skip, your country, and how far to go", () => {
    const out = tasteInsights([
      w(["Cabernet Sauvignon"], "Israel", [4.5, 4]),
      w(["Malbec"], "Argentina", [4]),           // already tasted: suggest the next neighbour
      w(["Pinot Grigio"], "Italy", [2.5, 3]),
      w(["Merlot"], "Israel", [4]),
    ]);
    expect(out.map((x) => x.kind)).toEqual(["love", "next", "skip", "country", "more"]);
    expect(out[0].vars).toMatchObject({ grape: "Cabernet Sauvignon", avg: "4.3" });
    expect(out[1].vars).toMatchObject({ next: "Cabernet Franc" });
    expect(out[1].to).toBe("/find?grape=Cabernet%20Franc&show=1");
    expect(out[2].vars).toMatchObject({ what: "Pinot Grigio" });
    expect(out[3].vars).toMatchObject({ country: "Israel" });
    expect(out[4].vars).toMatchObject({ n: 4 }); // 6 ratings so far, 10 makes it sharp
  });
  it("nothing without ratings", () => {
    expect(tasteInsights([w(["Merlot"], "Israel", [])])).toEqual([]);
  });
});
