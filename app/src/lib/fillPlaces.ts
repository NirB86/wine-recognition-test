// Wines saved on this phone with no region and no country get one (lib/place.ts), once each.
import { db, getSetting, setSetting } from "./db";
import { search } from "./searchClient";

export async function fillPlaces() {
  const tried = new Set(await getSetting<string[]>("placeTried", []));
  const empty = (await db.wines.toArray()).filter((w) => !w.region && !w.country && !tried.has(w.key));
  for (const w of empty) {
    const p = await search.place(w.winery ?? "", w.name ?? "").catch(() => null);
    if (p && (p.region || p.country)) await db.wines.update(w.key, { region: p.region, country: p.country });
    tried.add(w.key);
  }
  if (empty.length) await setSetting("placeTried", [...tried].slice(-500));
}
