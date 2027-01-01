// React hooks over the local database and the search worker.
import { withAppellation } from "./appellations";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import { avg, db } from "./db";
import { datasetReady, search, type WineEntry } from "./searchClient";
import type { StoredWine, Tasting } from "./types";
import type { Estimate } from "./estimate";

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

export type AnyWine = (StoredWine | WineEntry) & { vintages?: number[]; estimated?: Estimate };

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
  const known = (stored ? { ...(entry ?? {}), ...stored, vintages: entry?.vintages } : entry ?? null) as AnyWine | null;
  // No region or country saved (a private or shared wine added without them): take the place from its name
  // ("Santa Cristina Toscana Rosso": Toscana, Italy), else from the winery's wines in the list. Shown only.
  const [place, setPlace] = useState<{ key: string; region: string; country: string } | null>(null);
  const placeless = !!known && !known.region && !known.country;
  useEffect(() => {
    if (!placeless || !known) return;
    let alive = true;
    (async () => {
      const p = await search.place(known.winery, known.name).catch(() => null);
      if (alive && p) setPlace({ key: known.key, region: p.region, country: p.country });
    })();
    return () => { alive = false; };
  }, [placeless, known?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const placed = known && placeless && place?.key === known.key ? { ...known, region: place.region, country: place.country } : known;
  // A wine with no grapes from a one-grape appellation (Chablis): that grape (lib/appellations.ts).
  const base = placed && !placed.grapes?.length ? withAppellation(placed) : placed;
  // Little known about it (a private wine, or a row with no body or food): estimate from its relatives.
  const thin = !!base && !(base as WineEntry).body && !(base as WineEntry).food?.length;
  const sig = base ? JSON.stringify([base.winery, base.region, base.country, base.type, base.grapes]) : "";
  const [est, setEst] = useState<{ sig: string; e: Estimate | null } | null>(null);
  useEffect(() => {
    if (!thin || !base) return;
    let alive = true;
    search.estimate({ winery: base.winery, region: base.region ?? "", country: base.country ?? "", type: base.type ?? "", grapes: base.grapes ?? [] })
      .then((e) => alive && setEst({ sig, e })).catch(() => {});
    return () => { alive = false; };
  }, [thin, sig]); // eslint-disable-line react-hooks/exhaustive-deps
  const e = thin && est?.sig === sig ? est.e : null;
  const wine = base && e ? {
    ...base, estimated: e,
    body: e.body, acidity: e.acidity, food: e.food,
    // alcohol and grapes never: they're on this bottle's label, and other wines don't say them (Carmel Vino: 11%, not Chardonnay)
    abv: base.abv, // grapes never
  } : base;
  return { wine, loading: stored === undefined && entry === undefined };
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
