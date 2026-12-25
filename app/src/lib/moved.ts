// When the wine list merges two copies of a wine (scripts/merge_off_twins.py), wines saved under the
// old key move to the one kept: tastings, bottles, photos and taught barcodes (db.mergeWine, which syncs).
import { db, mergeWine } from "./db";
import { search } from "./searchClient";

/** Once per list of moves: merge saved wines whose key moved. */
export async function moveRenamedWines(): Promise<number> {
  const moved = await search.moved();
  if (!moved.length) return 0;
  const done = `movedWines:${moved.length}`;
  if (await db.kv.get(done)) return 0;
  const to = new Map(moved);
  const mine = (await db.wines.toCollection().primaryKeys()) as string[];
  let n = 0;
  for (const old of mine) {
    const key = to.get(old);
    if (!key) continue;
    const [entry] = await search.get([key]);
    if (!entry) continue;
    await mergeWine(old, entry);
    n++;
  }
  // Tastings of a wine never saved itself (rare) still point to the old key, which still opens the wine.
  await db.kv.put({ key: done, value: new Date().toISOString() });
  return n;
}
