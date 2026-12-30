// The personal wine memory, stored on the device (IndexedDB). Export/import in exportData.ts.
import Dexie, { type Table, type Transaction } from "dexie";
import type { WineEntry } from "./matcher";
import type { Photo, StoredWine, Tasting, Vintage } from "./types";

class WineDB extends Dexie {
  wines!: Table<StoredWine, string>;
  vintages!: Table<Vintage, string>;
  tastings!: Table<Tasting, string>;
  photos!: Table<Photo, string>;
  kv!: Table<{ key: string; value: unknown }, string>;

  constructor() {
    super("wine-memory");
    this.version(1).stores({
      wines: "key, source, country, region, type, createdAt",
      vintages: "id, wineKey, updatedAt", // booleans cannot be indexed in IndexedDB
      tastings: "id, wineKey, [wineKey+year], date, rating, updatedAt",
      photos: "id",
      kv: "key",
    });
    // v2: syncAt = when the record last changed on this device, set automatically (see hooks below).
    this.version(2).stores({
      wines: "key, source, country, region, type, createdAt, syncAt",
      vintages: "id, wineKey, updatedAt, syncAt",
      tastings: "id, wineKey, [wineKey+year], date, rating, updatedAt, syncAt",
      photos: "id, syncAt",
    }).upgrade(async (tx) => {
      const at = now();
      for (const t of SYNCED) await tx.table(t).toCollection().modify((r: Synced) => void (r.syncAt ??= at));
    });
  }
}

/** Tables that sync to the account (kv holds only device settings and caches). */
export const SYNCED = ["wines", "vintages", "tastings", "photos"] as const;
export type SyncedTable = (typeof SYNCED)[number];
type Synced = { syncAt?: string };

export const db = new WineDB();

/** Writes made inside db.transaction(...) with this tag come from the account: keep their syncAt. */
export const REMOTE = Symbol("remote");
const isRemote = (tx?: Transaction) => !!(tx && (tx as unknown as Record<symbol, boolean>)[REMOTE]);
export function markRemote(tx: Transaction) {
  (tx as unknown as Record<symbol, boolean>)[REMOTE] = true;
}

let onLocalChange: () => void = () => {};
/** Called after any local change to synced data (the sync module uses it to push soon). */
export function setLocalChangeListener(f: () => void) {
  onLocalChange = f;
}
for (const name of SYNCED) {
  const t = db.table<Synced, string>(name);
  t.hook("creating", (_pk, obj, tx) => {
    if (isRemote(tx)) return;
    obj.syncAt = now();
    onLocalChange();
  });
  t.hook("updating", (mods, _pk, _obj, tx) => {
    if (isRemote(tx) || "syncAt" in mods) return;
    onLocalChange();
    return { syncAt: now() };
  });
}

/** Delete a tasting, leaving a marker so the deletion reaches the account too. */
export async function deleteTasting(id: string) {
  await db.transaction("rw", db.tastings, db.kv, async () => {
    await db.tastings.delete(id);
    await db.kv.put({ key: `deleted:tastings|${id}`, value: now() });
  });
  onLocalChange();
}

/** Remove a wine from the cellar: its vintages, tastings and their photos too, on this phone and (via markers) in the account. */
export async function deleteWine(key: string) {
  await db.transaction("rw", [db.wines, db.vintages, db.tastings, db.photos, db.kv], async () => {
    const [w, vs, ts] = await Promise.all([db.wines.get(key), db.vintages.where("wineKey").equals(key).toArray(), db.tastings.where("wineKey").equals(key).toArray()]);
    const photos = [w?.labelPhotoId, ...vs.map((v) => v.labelPhotoId), ...ts.flatMap((t) => t.photoIds)].filter((p): p is string => !!p);
    const at = now();
    const gone: [string, string[]][] = [["wines", w ? [key] : []], ["vintages", vs.map((v) => v.id)], ["tastings", ts.map((t) => t.id)], ["photos", photos]];
    for (const [kind, ids] of gone) {
      if (!ids.length) continue;
      await db.table(kind).bulkDelete(ids);
      await db.kv.bulkPut(ids.map((id) => ({ key: `deleted:${kind}|${id}`, value: at })));
    }
    await db.kv.delete(`summary:${key}`);
  });
  onLocalChange();
}

/**
 * Move a tasting to another wine (when a scan or a tap picked the wrong one). The label photo
 * comes along if the new wine has none. The old wine leaves the cellar once nothing is left on it.
 */
export async function moveTasting(id: string, to: WineEntry | StoredWine, year: number) {
  const t = await db.tastings.get(id);
  if (!t) return;
  const target = await ensureWine(to);
  const oldWine = await db.wines.get(t.wineKey);
  const oldLabel = (await db.vintages.get(`${t.wineKey}|${t.year}`))?.labelPhotoId ?? oldWine?.labelPhotoId;
  const v = await ensureVintage(target.key, year, { want: false });
  if (oldLabel && !v.labelPhotoId) await db.vintages.update(v.id, { labelPhotoId: oldLabel, updatedAt: now() });
  if (oldLabel && !target.labelPhotoId) await db.wines.update(target.key, { labelPhotoId: oldLabel });
  await db.tastings.update(id, { wineKey: target.key, year, updatedAt: now() });
}

/**
 * Merge a duplicate into another wine: every tasting, vintage (want, bottles, notes) and label photo
 * goes to the target, then the duplicate leaves the cellar.
 */
export async function mergeWine(fromKey: string, to: WineEntry | StoredWine) {
  if (fromKey === to.key) return;
  const target = await ensureWine(to);
  const from = await db.wines.get(fromKey);
  const [vs, ts] = await Promise.all([db.vintages.where("wineKey").equals(fromKey).toArray(), db.tastings.where("wineKey").equals(fromKey).toArray()]);
  for (const v of vs) {
    const into = await db.vintages.get(`${target.key}|${v.year}`);
    await ensureVintage(target.key, v.year, {
      want: (into?.want ?? false) || v.want,
      bottles: (into?.bottles ?? 0) + (v.bottles ?? 0) || undefined,
      labelPhotoId: into?.labelPhotoId ?? v.labelPhotoId,
      price: into?.price ?? v.price, shop: into?.shop ?? v.shop,
      drinkFrom: into?.drinkFrom ?? v.drinkFrom, drinkTo: into?.drinkTo ?? v.drinkTo,
      recommendedBy: into?.recommendedBy ?? v.recommendedBy, place: into?.place ?? v.place,
    });
  }
  for (const t of ts) await db.tastings.update(t.id, { wineKey: target.key, updatedAt: now() });
  if (from?.labelPhotoId && !target.labelPhotoId) await db.wines.update(target.key, { labelPhotoId: from.labelPhotoId });
  // Barcodes taught on the duplicate find the target from now on.
  if (from?.barcodes?.length) {
    const mine = (await db.wines.get(target.key))?.barcodes ?? [];
    await db.wines.update(target.key, { barcodes: [...new Set([...mine, ...from.barcodes])] });
  }
  // Remove the duplicate itself (its tastings and photos now belong to the target).
  await db.transaction("rw", [db.wines, db.vintages, db.kv], async () => {
    const at = now();
    await db.vintages.bulkDelete(vs.map((v) => v.id));
    await db.kv.bulkPut(vs.map((v) => ({ key: `deleted:vintages|${v.id}`, value: at })));
    if (from) {
      await db.wines.delete(fromKey);
      await db.kv.put({ key: `deleted:wines|${fromKey}`, value: at });
    }
    await db.kv.delete(`summary:${fromKey}`);
  });
  onLocalChange();
  return target;
}

/** Change the bottles owned of one vintage by delta (never below 0). */
export async function changeBottles(wine: WineEntry | StoredWine, year: number, delta: number) {
  const w = await ensureWine(wine);
  const v = await db.vintages.get(`${w.key}|${year}`);
  const n = Math.max(0, (v?.bottles ?? 0) + delta);
  return ensureVintage(w.key, year, { bottles: n });
}

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
export const now = () => new Date().toISOString();
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Make sure a wine is in the collection (snapshot of its X-Wines entry). */
export async function ensureWine(e: WineEntry | StoredWine): Promise<StoredWine> {
  const existing = await db.wines.get(e.key);
  if (existing) return existing;
  const w: StoredWine = {
    key: e.key, source: e.source, xid: e.xid, ...(e.origin ? { origin: e.origin } : {}), name: e.name, winery: e.winery, country: e.country,
    region: e.region, type: e.type, grapes: e.grapes, abv: e.abv ?? null, createdAt: now(),
  };
  await db.wines.put(w);
  return w;
}

export async function ensureVintage(wineKey: string, year: number, patch: Partial<Vintage> = {}): Promise<Vintage> {
  const id = `${wineKey}|${year}`;
  const v = (await db.vintages.get(id)) ?? { id, wineKey, year, want: false, updatedAt: now() };
  const next = { ...v, ...patch, updatedAt: now() };
  await db.vintages.put(next);
  return next;
}

export async function savePhoto(blob: Blob): Promise<string> {
  const id = uid();
  await db.photos.put({ id, blob, createdAt: now() });
  return id;
}

/** Keys of every wine the user has tasted or wants to try. */
export async function collectionKeys(): Promise<string[]> {
  const [t, v] = await Promise.all([db.tastings.orderBy("wineKey").uniqueKeys(), db.vintages.filter((x) => x.want || (x.bottles ?? 0) > 0).toArray()]);
  return [...new Set([...(t as string[]), ...v.map((x) => x.wineKey)])];
}

export function avg(ns: number[]): number | null {
  return ns.length ? Math.round((ns.reduce((a, b) => a + b, 0) / ns.length) * 10) / 10 : null;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  return ((await db.kv.get(key))?.value as T) ?? fallback;
}
export async function setSetting(key: string, value: unknown) {
  await db.kv.put({ key, value });
}

/** The middle value (the average of the two middle ones for an even count). */
export function median(ns: number[]): number {
  const s = [...ns].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
