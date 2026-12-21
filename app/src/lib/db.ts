// The personal wine memory, stored on the device (IndexedDB). Export/import in exportData.ts.
import Dexie, { type Table } from "dexie";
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
  }
}

export const db = new WineDB();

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
    key: e.key, source: e.source, xid: e.xid, name: e.name, winery: e.winery, country: e.country,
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
  const [t, v] = await Promise.all([db.tastings.orderBy("wineKey").uniqueKeys(), db.vintages.filter((x) => x.want).toArray()]);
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
