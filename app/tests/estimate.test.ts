import { describe, expect, it } from "vitest";
import { estimate } from "../src/lib/estimate";
import type { WineEntry } from "../src/lib/matcher";

const e = (o: Partial<WineEntry>): WineEntry => ({ key: "x:" + Math.random(), source: "xwines", name: "", winery: "", country: "Italy", region: "", type: "Red", grapes: [], vintages: [], ...o });
const list = [
  e({ winery: "Ippolito 1845", region: "Cirò Classico", grapes: ["Gaglioppo"], body: "Full-bodied", acidity: "High", food: ["Beef", "Lamb"], abv: 14 }),
  e({ winery: "Ippolito 1845", region: "Cirò Classico", grapes: ["Gaglioppo"], body: "Full-bodied", acidity: "High", food: ["Beef", "Game Meat"], abv: 13.5 }),
  e({ winery: "Librandi", region: "Cirò", grapes: ["Gaglioppo"], body: "Medium-bodied", acidity: "High", food: ["Pasta", "Beef"], abv: 13 }),
  e({ winery: "Ippolito 1845", region: "Cirò", type: "White", grapes: ["Greco"], body: "Light-bodied", food: ["Fish"], abv: 12 }),
];

describe("estimate", () => {
  it("uses the same producer's reds first", () => {
    const r = estimate({ winery: "Ippolito 1845", region: "Cirò", country: "Italy", type: "Red", grapes: [] }, list, { producer: 2, region: 3, country: 8 })!;
    expect(r.basis).toEqual({ by: "producer", n: 2, place: "Ippolito 1845" });
    expect(r).toMatchObject({ body: "Full-bodied", acidity: "High", grapes: ["Gaglioppo"], abv: 14 });
    expect(r.food).toContain("Beef");
  });
  it("falls back to the region's wines of that colour", () => {
    const r = estimate({ winery: "Someone New", region: "Cirò", country: "Italy", type: "Red", grapes: [] }, list, { producer: 1, region: 3, country: 8 })!;
    expect(r.basis.by).toBe("region");
    expect(r.basis.n).toBe(3);
    expect(r.food[0]).toBe("Beef");
  });
  it("two wines by the producer are too few by default: the region's wines instead", () => {
    const r = estimate({ winery: "Ippolito 1845", region: "Cirò", country: "Italy", type: "Red", grapes: [] }, list)!;
    expect(r.basis.by).toBe("region");
  });
  it("one other white by the producer says nothing about this one (Carmel Vino is not Chardonnay)", () => {
    const one = [e({ winery: "Carmel", country: "Israel", type: "White", grapes: ["Chardonnay", "Emerald Riesling"], body: "Full-bodied", food: ["Fish"] })];
    expect(estimate({ winery: "Carmel", region: "", country: "Israel", type: "White", grapes: [] }, one)).toBeNull();
  });
  it("gives nothing when there is too little to go on", () => {
    expect(estimate({ winery: "X", region: "Nowhere", country: "Peru", type: "Red", grapes: [] }, list)).toBeNull();
  });
});
