// Promise wrapper around the search worker.
import type { Place } from "./place";
import type { Draft } from "./draftWine";
import type { PrefsArgs } from "./recognize";
import type { Learned } from "./learned";
import type { Estimate } from "./estimate";
import type { WineEntry, SearchOptions } from "./matcher";
import type { ScoredEntry } from "./search.worker";
import type { LabelReading } from "./types";
import type { TasteAnswers } from "./suggest";

const worker = new Worker(new URL("./search.worker.ts", import.meta.url), { type: "module" });
let seq = 0;
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
worker.onmessage = (ev) => {
  const p = pending.get(ev.data.id);
  if (!p) return;
  pending.delete(ev.data.id);
  if (ev.data.error) p.reject(new Error(ev.data.error));
  else p.resolve(ev.data.result);
};

function call<T>(op: string, args?: unknown): Promise<T> {
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    worker.postMessage({ id, op, args });
  });
}

export const datasetReady = call<{ count: number }>("init", {
  // absolute: inside the worker a relative address would resolve against the worker's own folder
  url: new URL(`${import.meta.env.BASE_URL}data/wines.json?v=${__WINES_VERSION__}`, document.baseURI).href,
});

export const search = {
  setPrivate: (entries: WineEntry[]) => call<boolean>("setPrivate", { entries }),
  /** What makes a wine likelier in a scan or search: friends' wines, your countries, home (lib/recognize.ts). */
  setPrefs: (p: PrefsArgs) => call<boolean>("setPrefs", p),
  /** Words read on labels you and others confirmed (lib/learned.ts). */
  setLearned: (learned: Learned) => call<boolean>("setLearned", { learned }),
  /** Wines other people shared, and barcode -> wine key (lib/community.ts). */
  setShared: (entries: WineEntry[], barcodes: Record<string, string>) => call<boolean>("setShared", { entries, barcodes }),
  query: (query: string, inCollection: string[], opts?: SearchOptions) =>
    call<ScoredEntry[]>("search", { query, inCollection, opts }),
  matchReading: (reading: LabelReading, inCollection: string[]) =>
    call<ScoredEntry[]>("matchReading", { reading, inCollection }),
  get: (keys: string[]) => call<(WineEntry | null)[]>("get", { keys }),
  similar: (key: string, inCollection: string[]) =>
    call<{ entry: WineEntry; reason: string }[]>("similar", { key, inCollection }),
  likeThis: (key: string, answers: TasteAnswers, inCollection: string[]) =>
    call<{ entry: WineEntry; reason: string }[]>("likeThis", { key, answers, inCollection }),
  stars: (c: { country: string; areas?: string[]; kinds: { id: string; type: string; grape?: string }[] }) =>
    call<{ id: string; count: number; best: WineEntry[] }[]>("stars", c),
  criteria: (c: { type?: string; country?: string; grape?: string; n?: number; areas?: string[] }) =>
    call<{ count: number; results: WineEntry[] }>("criteria", c),
  /** Producers whose wines Israeli supermarkets sell. */
  shopWineries: () => call<string[]>("shopWineries", {}),
  facets: () => call<{ countries: string[]; grapes: string[]; wineCountries: string[] }>("facets"),
  /** Body, food, alcohol… for a wine the list knows little about, from its relatives (lib/estimate.ts). */
  estimate: (wine: Pick<WineEntry, "winery" | "region" | "country" | "type" | "grapes">) => call<Estimate | null>("estimate", { wine }),
  /** Names to suggest while typing a producer, region, country or grape (most common first). */
  complete: (field: "winery" | "region" | "country" | "grape", typed: string, country?: string) => call<string[]>("complete", { field, typed, country }),
  /** A private wine drafted from the words read on a label (lib/draftWine.ts). */
  draft: (words: [string, number][]) => call<Draft | null>("draft", { words }),
  place: (winery: string, name: string) => call<Place | null>("place", { winery, name }),
  /** Wines merged into another in the wine list: [old key, new key] (lib/moved.ts). */
  moved: () => call<[string, string][]>("moved", {}),
  /** The wine-list wine with this barcode (Open Food Facts), if any. */
  barcode: (code: string) => call<WineEntry | null>("barcode", { code }),
};

export type { ScoredEntry, WineEntry };
