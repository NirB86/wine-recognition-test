// React hooks over the local database and the search worker.
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { avg, db } from "./db";
import { datasetReady, search, type WineEntry } from "./searchClient";
import type { StoredWine, Tasting } from "./types";

export function useDataset() {
  const [state, setState] = useState<{ ready: boolean; count: number; error?: string }>({ ready: false, count: 0 });
  useEffect(() => {
    datasetReady.then((r) => setState({ ready: true, count: r.count })).catch((e) => setState({ ready: false, count: 0, error: String(e.message ?? e) }));
  }, []);
  return state;
}

/** Keys of wines tasted or wanted. */
export function useCollectionKeys(): string[] {
  return useLiveQuery(async () => {
    const [t, v] = await Promise.all([db.tastings.toArray(), db.vintages.filter((x) => x.want || (x.bottles ?? 0) > 0).toArray()]);
    return [...new Set([...t.map((x) => x.wineKey), ...v.map((x) => x.wineKey)])];
  }, []) ?? [];
}

export type AnyWine = (StoredWine | WineEntry) & { vintages?: number[] };

/** The wine from the collection if it is there, else from X-Wines; plus its X-Wines vintages. */
export function useWine(key: string | undefined): { wine: AnyWine | null; loading: boolean } {
  const stored = useLiveQuery(() => (key ? db.wines.get(key) : undefined), [key]);
  const [entry, setEntry] = useState<WineEntry | null | undefined>(undefined);
  useEffect(() => {
    if (!key) return;
    setEntry(undefined);
    if (key.startsWith("x:") || key.startsWith("s:")) search.get([key]).then(([e]) => setEntry(e)).catch(() => setEntry(null));
    else setEntry(null);
  }, [key]);
  const wine = stored ? { ...(entry ?? {}), ...stored, vintages: entry?.vintages } : entry ?? null;
  return { wine: wine as AnyWine | null, loading: stored === undefined && entry === undefined };
}

export function useTastings(key: string | undefined): Tasting[] {
  return useLiveQuery(() => (key ? db.tastings.where("wineKey").equals(key).toArray() : []), [key])
    ?.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)) ?? [];
}

export interface WineStatus {
  tasted: boolean;
  want: boolean;
  bottles: number;
  avg: number | null;
}

/** Per wine key: tasted (any vintage), on the want list, average rating. */
export function useStatuses(): Map<string, WineStatus> {
  return useLiveQuery(async () => {
    const m = new Map<string, WineStatus>();
    const get = (k: string) => m.get(k) ?? (m.set(k, { tasted: false, want: false, bottles: 0, avg: null }), m.get(k)!);
    const [t, v] = await Promise.all([db.tastings.toArray(), db.vintages.toArray()]);
    const by = new Map<string, number[]>();
    for (const x of t) {
      get(x.wineKey).tasted = true;
      by.set(x.wineKey, [...(by.get(x.wineKey) ?? []), x.rating]);
    }
    for (const x of v) {
      if (x.want) get(x.wineKey).want = true;
      if ((x.bottles ?? 0) > 0) get(x.wineKey).bottles += x.bottles!;
    }
    for (const [k, rs] of by) get(k).avg = avg(rs);
    return m;
  }, []) ?? new Map();
}
