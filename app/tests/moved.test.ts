// A wine merged into another in the wine list: the one saved under the old key moves, with its tastings and barcodes.
import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";

const target = { key: "x:2", source: "xwines" as const, name: "Riesling", winery: "Jean Biecher", country: "France", region: "Alsace", type: "White", grapes: ["Riesling"], vintages: [] };
vi.mock("../src/lib/searchClient", () => ({
  search: { moved: async () => [["x:1", "x:2"]], get: async (keys: string[]) => keys.map((k) => (k === "x:2" ? target : null)) },
}));

import { db } from "../src/lib/db";
import { moveRenamedWines } from "../src/lib/moved";

describe("moved wines", () => {
  it("moves a saved wine, its tastings and taught barcodes, once", async () => {
    await db.wines.put({ key: "x:1", source: "xwines", name: "Riesling 2013", winery: "Jean Biecher", country: "France", region: "Alsace", type: "White", grapes: [], createdAt: "", barcodes: ["3245"] } as never);
    await db.tastings.put({ id: "t1", wineKey: "x:1", year: 2013, date: "2026-01-01", rating: 4, aromas: [], palate: {}, photoIds: [], complete: true, createdAt: "", updatedAt: "" });
    expect(await moveRenamedWines()).toBe(1);
    expect(await db.wines.get("x:1")).toBeUndefined();
    expect((await db.wines.get("x:2"))?.barcodes).toEqual(["3245"]);
    expect((await db.tastings.get("t1"))?.wineKey).toBe("x:2");
    expect(await moveRenamedWines()).toBe(0); // already done
  });
});
