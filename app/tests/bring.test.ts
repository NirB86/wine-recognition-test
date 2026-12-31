import { describe, expect, it } from "vitest";
import { toBring } from "../src/lib/bring";
import { DISHES } from "../src/lib/pairing";
import { isKosher, pricesOf, setShelf } from "../src/lib/shelf";
import type { WineEntry } from "../src/lib/matcher";

const wine = (key: string, winery: string, type: string, grapes: string[], q?: number): WineEntry =>
  ({ key, source: "xwines", name: grapes.join(" "), winery, region: "", country: "Israel", type, grapes, q } as WineEntry);
const steak = DISHES.find((d) => d.id === "steak")!;
const fish = DISHES.find((d) => d.id === "whitefish")!;
const shelf = [
  { w: wine("x:1", "Barkan", "Red", ["Cabernet Sauvignon"], 400), price: 59.9, chain: "Shufersal", kosher: true },
  { w: wine("x:2", "Barkan", "Red", ["Merlot"], 380), price: 49.9, chain: "Shufersal", kosher: true },
  { w: wine("x:3", "Recanati", "White", ["Sauvignon Blanc"], 390), price: 45, chain: "Rami Levy", kosher: true },
  { w: wine("x:4", "Vitkin", "Red", ["Syrah"], 420), price: 110, chain: "Yochananof", kosher: false },
  { w: wine("x:5", "Carmel", "Dessert", ["Muscat"], 380), price: 40, chain: "Shufersal", kosher: true },
];

describe("what to bring", () => {
  it("picks what goes with the dish, within the budget, one per winery", () => {
    const r = toBring(shelf, { dish: steak, budget: 80, kosher: false });
    expect(r.map((b) => b.w.key)).toEqual(["x:1"]); // the Merlot is the same winery; Syrah over budget; no white with steak
    expect(r[0].line).toBe(steak.why);
  });
  it("keeps tannic reds away from fish", () => {
    const r = toBring(shelf, { dish: fish, budget: 200, kosher: false });
    expect(r[0].w.key).toBe("x:3");
    expect(r.some((b) => b.w.key === "x:1" || b.w.key === "x:4")).toBe(false);
  });
  it("kosher only, and no dessert wine for the hosts", () => {
    const r = toBring(shelf, { dish: null, budget: 200, kosher: true });
    expect(r.some((b) => b.w.key === "x:4" || b.w.key === "x:5")).toBe(false);
    expect(r.length).toBe(2);
  });
});

describe("shelf", () => {
  it("prices cheapest first, by the wine's key, and kosher marks", () => {
    setShelf({ updated: "2026-12-30", chains: ["Shufersal", "Rami Levy"], prices: { "7": [[1, 46.9, 0, "2026-12-30"], [0, 49.9, 1500, "2026-12-29"]] }, kosher: [7] });
    expect(pricesOf("x:7")).toEqual([{ chain: "Rami Levy", price: 46.9, ml: 0, day: "2026-12-30" }, { chain: "Shufersal", price: 49.9, ml: 1500, day: "2026-12-29" }]);
    expect(pricesOf("p:abc")).toEqual([]);
    expect(isKosher("x:7")).toBe(true);
    expect(isKosher("x:8")).toBe(false);
    setShelf(null);
  });
});
