// Promise wrapper around the search worker.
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
  query: (query: string, inCollection: string[], opts?: SearchOptions) =>
    call<ScoredEntry[]>("search", { query, inCollection, opts }),
  matchReading: (reading: LabelReading, inCollection: string[]) =>
    call<ScoredEntry[]>("matchReading", { reading, inCollection }),
  get: (keys: string[]) => call<(WineEntry | null)[]>("get", { keys }),
  similar: (key: string, inCollection: string[]) =>
    call<{ entry: WineEntry; reason: string }[]>("similar", { key, inCollection }),
  likeThis: (key: string, answers: TasteAnswers, inCollection: string[]) =>
    call<{ entry: WineEntry; reason: string }[]>("likeThis", { key, answers, inCollection }),
  criteria: (c: { type?: string; country?: string; grape?: string }) =>
    call<{ count: number; results: WineEntry[] }>("criteria", c),
  facets: () => call<{ countries: string[]; grapes: string[] }>("facets"),
};

export type { ScoredEntry, WineEntry };
