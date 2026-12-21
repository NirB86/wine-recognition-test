// Local change tracking used by sync: local writes get a fresh syncAt, writes from the account keep theirs.
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { db, deleteTasting, markRemote } from "../src/lib/db";

const wine = { key: "x:1", source: "xwines" as const, name: "N", winery: "W", country: "C", region: "R", type: "Red", grapes: [], createdAt: "2026-01-01T00:00:00Z" };

describe("sync tracking", () => {
  it("stamps local creates and updates", async () => {
    await db.wines.put(wine);
    const a = (await db.wines.get("x:1")) as { syncAt?: string };
    expect(a.syncAt).toBeTruthy();
    await new Promise((r) => setTimeout(r, 5));
    await db.wines.update("x:1", { name: "N2" });
    const b = (await db.wines.get("x:1")) as { syncAt?: string };
    expect(b.syncAt! > a.syncAt!).toBe(true);
  });

  it("keeps the account's time on remote writes", async () => {
    await db.transaction("rw", db.wines, async (tx) => {
      markRemote(tx);
      await db.wines.put({ ...wine, name: "Remote", syncAt: "2020-05-05T00:00:00.000Z" } as typeof wine);
    });
    expect(((await db.wines.get("x:1")) as { syncAt?: string }).syncAt).toBe("2020-05-05T00:00:00.000Z");
  });

  it("leaves a marker when a tasting is deleted", async () => {
    await db.tastings.put({ id: "t1", wineKey: "x:1", year: 2019, date: "2026-01-01", rating: 4, aromas: [], palate: {}, photoIds: [], complete: true, createdAt: "", updatedAt: "" });
    await deleteTasting("t1");
    expect(await db.tastings.get("t1")).toBeUndefined();
    expect(await db.kv.get("deleted:tastings|t1")).toBeTruthy();
  });
});
