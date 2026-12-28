import { describe, expect, it } from "vitest";
import { tonightPicks } from "../src/lib/tonight";
import { askAbout, keepScan, notThis } from "../src/lib/correction";

const item = (key: string, o: Partial<{ type: string; grapes: string[]; bottles: number; rating: number | null; stockYear: number | null; drinkBy: number | null }>) => ({
  w: { key, type: o.type ?? "Red", grapes: o.grapes ?? ["Cabernet Sauvignon"], winery: key, name: key, country: "France", region: "" },
  bottles: o.bottles ?? 1, rating: o.rating ?? null, stockYear: o.stockYear ?? null, drinkBy: o.drinkBy ?? null,
});

describe("tonight: one bottle from the cellar", () => {
  it("a bottle past its best years comes first, with why", () => {
    const p = tonightPicks([
      item("young cab", { stockYear: 2024 }), // Cabernet: best from 2027
      item("old sauvignon", { type: "White", grapes: ["Sauvignon Blanc"], stockYear: 2020 }), // best to 2023
      item("loved", { stockYear: 2019, rating: 4.5 }),
    ], [], 2026);
    expect(p.map((x) => x.item.w.key)).toEqual(["old sauvignon", "loved", "young cab"]);
    expect(p[0].why).toBe("Past its best years: better open it soon");
    expect(p[1]).toMatchObject({ why: "You gave it ★ {n}", n: 4.5 });
    expect(p[2]).toMatchObject({ why: "Still young: it will be better from {n}", n: 2027 });
  });
  it("a drink-by year you set counts; empty bottles are left out", () => {
    const p = tonightPicks([item("set", { stockYear: 2024, drinkBy: 2026 }), item("none", { bottles: 0, stockYear: 2010 })], [], 2026);
    expect(p).toHaveLength(1);
    expect(p[0].why).toBe("In its last good years");
  });
});

describe("after a scan that missed: is this the bottle?", () => {
  it("asks for 15 minutes, not after No for that wine, and not with nothing read", () => {
    keepScan([["CARMEL", 90]], null, null);
    expect(askAbout("x:1")).toBe(true);
    notThis("x:1");
    expect(askAbout("x:1")).toBe(false);
    expect(askAbout("x:2")).toBe(true);
    expect(askAbout("x:2", Date.now() + 16 * 60_000)).toBe(false);
    keepScan([], null, null);
    expect(askAbout("x:3")).toBe(false);
  });
});
