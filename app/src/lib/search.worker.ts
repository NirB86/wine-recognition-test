/// <reference lib="webworker" />
// Holds the X-Wines dataset (100K wines) and answers searches off the main thread.

import { expand, type Dataset } from "./dataset";
import { estimate } from "./estimate";
import { Matcher, inRegion, type SearchOptions, type WineEntry } from "./matcher";
import { colourOf, norm } from "./normalize";
import { hasHebrew, readHebrew, setCountries } from "./hebrewNames";
import type { LabelReading } from "./types";
import { suggestFrom, type TasteAnswers } from "./suggest";
import { Drafter, type Draft } from "./draftWine";

import { ISO, tk } from "./i18n";

setCountries(ISO);
export interface ScoredEntry extends WineEntry {
  score: number;
  recall: number;
}

let xw: Matcher | null = null;
let priv = new Matcher([]);
// Private wines, plus wines other people shared (community.sql): searched together, off the big list.
let privEntries: WineEntry[] = [];
let sharedEntries: WineEntry[] = [];
let sharedBarcodes = new Map<string, string>();
const rebuildPriv = () => {
  const own = new Set(privEntries.map((e) => e.key));
  priv = new Matcher([...privEntries, ...sharedEntries.filter((e) => !own.has(e.key))], grapeNames);
};
let byKey = new Map<string, WineEntry>();
let grapeNames: string[] = [];
let byGrape = new Map<string, number[]>();
let ready: Promise<void> | null = null;
let dataset: Dataset | null = null;
let drafter: Drafter | null = null;
let barcodes = new Map<string, string>(); // barcode -> wine key (from Open Food Facts)

async function load(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load wine list (${res.status})`);
  const d: Dataset = await res.json();
  const entries = expand(d);
  grapeNames = d.tables.grape;
  dataset = d;
  for (const [code, id] of Object.entries(d.barcodes ?? {})) barcodes.set(code, `x:${id}`);
  xw = new Matcher(entries, grapeNames);
  entries.forEach((e, i) => {
    byKey.set(e.key, e);
    for (const g of e.grapes) {
      const k = norm(g);
      const l = byGrape.get(k);
      if (l) l.push(i);
      else byGrape.set(k, [i]);
    }
  });
}

/** A search typed in Hebrew: as typed (private wines with Hebrew names), and read into the wine list's names. */
function typed(query: string, opts: SearchOptions, inCollection: Set<string>): ScoredEntry[] {
  if (!hasHebrew(query)) return both(query, opts, inCollection);
  const h = readHebrew(query);
  const asTyped = both(query, opts, inCollection);
  let read: ScoredEntry[] = [];
  const hOpts: SearchOptions = { ...opts, region: h.region, country: h.country ?? opts.country, countryWeight: h.country ? 10 : opts.countryWeight, type: h.type ?? opts.type };
  if (h.text) read = both(h.text, hOpts, inCollection);
  else if (h.region || h.country || h.type) read = inPlace(hOpts, inCollection);
  const best = new Map<string, ScoredEntry>();
  for (const e of [...read, ...asTyped]) if (!best.has(e.key) || best.get(e.key)!.score < e.score) best.set(e.key, e);
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 8);
}

/** Just a place or a colour ("ריוחה", "יין אדום מהגליל"): your wines from there first, then the wine list's. */
function inPlace(opts: SearchOptions, inCollection: Set<string>): ScoredEntry[] {
  const fits = (e: WineEntry) =>
    (!opts.region || inRegion(e.region, opts.region)) &&
    (!opts.country || e.country === opts.country) &&
    (!opts.type || colourOf(e.type) === colourOf(opts.type));
  const limit = opts.limit ?? 8;
  const out: ScoredEntry[] = [];
  for (const m of [priv, xw]) {
    for (const e of m?.entries ?? []) {
      const mine = inCollection.has(e.key) || e.source === "private";
      if ((!mine && out.length >= limit * 4) || !fits(e)) continue;
      out.push({ ...e, score: mine ? 80 : 70, recall: 100 });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

function both(query: string, opts: SearchOptions, inCollection: Set<string>): ScoredEntry[] {
  const out: ScoredEntry[] = [];
  for (const m of [priv, xw]) {
    if (!m) continue;
    for (const h of m.search(query, { ...opts, limit: (opts.limit ?? 8) + 4 })) {
      const e = m.entries[h.index];
      // Wines already in the collection come first when the fit is about as good.
      out.push({ ...e, score: Math.min(100, h.score + (inCollection.has(e.key) ? 3 : 0)), recall: h.recall });
    }
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, opts.limit ?? 8);
}

function matchReading(r: LabelReading, inCollection: Set<string>) {
  const opts: SearchOptions = {
    country: r.country || null, type: r.wine_type === "unknown" ? null : r.wine_type, grapes: r.grapes, limit: 5,
  };
  // Words read on the phone: drop the noise (words with nothing like them in either list), then a plain
  // search, which does best with them (reports/20261222-ocr).
  if (r.onDevice) {
    const q = r.readerWords?.length
      ? [...new Set([priv, xw].flatMap((m) => (m ? m.readerQuery(r.readerWords!).split(" ") : [])).filter(Boolean))].join(" ")
      : "";
    // Hebrew words (an Israeli label): grapes, wineries and regions in the wine list's names.
    const he = readHebrew((r.readerWords ?? []).filter(([t]) => hasHebrew(t)).map(([t]) => t).join(" "), { misread: true });
    if (he.text || he.region) {
      const where = he.country ?? (he.region ? "Israel" : null);
      // The raw Hebrew words only for your own wines: in the wine list they would match the few wines
      // with Hebrew in their names (any "קברנה סוביניון") rather than the one on the label.
      const latin = (r.readerWords ?? []).filter(([t]) => !hasHebrew(t));
      const ownWords = priv.readerQuery(r.readerWords ?? []);
      const listWords = xw?.readerQuery(latin) ?? "";
      const q2 = [...new Set([ownWords, listWords, he.text].join(" ").split(" ").filter(Boolean))].join(" ");
      return both(q2 || r.wine_name, { limit: 5, region: he.region, country: where, countryWeight: where ? 10 : 2 }, inCollection);
    }
    return both(q || r.wine_name, { limit: 5 }, inCollection);
  }
  let best = both(`${r.producer} ${r.wine_name}`, { ...opts, coverageWeight: 0.7 }, inCollection);
  if (!best.length || best[0].score < 90) {
    const text = (r.visible_text ?? []).join(" ").slice(0, 300);
    const alt = text.trim() ? both(text, { ...opts, coverageWeight: 0.35 }, inCollection) : [];
    if (alt.length && (!best.length || alt[0].score > best[0].score)) best = alt;
  }
  return best;
}

function similar(key: string, exclude: Set<string>) {
  const w = byKey.get(key) ?? priv.entries.find((e) => e.key === key);
  if (!w || !xw) return [];
  const out: { entry: WineEntry; reason: string }[] = [];
  const seen = new Set([key, ...exclude]);
  const colour = colourOf(w.type);
  const grape = w.grapes[0] ? norm(w.grapes[0]) : "";
  const pool = grape ? byGrape.get(grape) ?? [] : [];
  const pick = (pred: (e: WineEntry) => boolean, reason: (e: WineEntry) => string, n: number) => {
    // Deterministic spread through the pool so the same wine always gets the same suggestions.
    const step = Math.max(1, Math.floor(pool.length / 997));
    for (let k = 0, taken = 0; k < pool.length && taken < n; k += step) {
      const e = xw!.entries[pool[(k * 7919) % pool.length]];
      if (seen.has(e.key) || !pred(e)) continue;
      seen.add(e.key);
      out.push({ entry: e, reason: reason(e) });
      taken++;
    }
  };
  if (grape) {
    pick((e) => e.region === w.region && colourOf(e.type) === colour, () => tk("Same grape and region"), 3);
    pick((e) => e.country !== w.country && colourOf(e.type) === colour, () => tk("Same grape, another country"), 3);
  }
  return out;
}

function criteria(c: { type?: string; country?: string; grape?: string }) {
  if (!xw) return { count: 0, results: [] as WineEntry[] };
  const g = c.grape ? norm(c.grape) : "";
  const pool = g ? (byGrape.get(g) ?? []).map((i) => xw!.entries[i]) : xw.entries;
  const res = pool.filter((e) =>
    (!c.type || colourOf(e.type) === colourOf(c.type) || (c.type === "Fortified" && e.type === "Dessert/Port")) &&
    (!c.country || e.country === c.country));
  return { count: res.length, results: res.slice(0, 10) };
}

// Suggestions while typing a producer, region, country or grape: names that start with (or have a
// word starting with) what was typed, then names containing it; the most common first.
type Field = "winery" | "region" | "country" | "grape";
const names = new Map<string, Map<string, { n: number; key: string; country: string }>>();
function nameIndex(field: Field) {
  let m = names.get(field);
  if (m) return m;
  m = new Map();
  for (const e of xw?.entries ?? []) {
    const vals = field === "grape" ? e.grapes : [e[field]];
    for (const v of vals) {
      if (!v) continue;
      const r = m.get(v);
      if (r) r.n++; else m.set(v, { n: 1, key: norm(v), country: e.country });
    }
  }
  names.set(field, m);
  return m;
}
function complete(field: Field, typed: string, country = "", max = 6): string[] {
  const q = norm(typed);
  if (q.length < 2) return [];
  const starts: [string, number][] = [], has: [string, number][] = [];
  for (const [name, r] of nameIndex(field)) {
    if (country && field === "region" && r.country !== country) continue;
    if (r.key === q) continue; // already typed in full
    if (r.key.startsWith(q) || r.key.includes(" " + q)) starts.push([name, r.n]);
    else if (q.length >= 3 && r.key.includes(q)) has.push([name, r.n]);
  }
  const best = (xs: [string, number][]) => xs.sort((a, b) => b[1] - a[1]).map(([n]) => n);
  return [...best(starts), ...best(has)].slice(0, max);
}

function facets() {
  const countries = new Map<string, number>();
  const grapes = new Map<string, number>();
  for (const e of xw?.entries ?? []) {
    countries.set(e.country, (countries.get(e.country) ?? 0) + 1);
    for (const g of e.grapes) grapes.set(g, (grapes.get(g) ?? 0) + 1);
  }
  const sorted = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  return { countries: sorted(countries), grapes: sorted(grapes) };
}

self.onmessage = async (ev: MessageEvent) => {
  const { id, op, args } = ev.data;
  try {
    let result: unknown;
    if (op === "init") {
      ready ??= load(args.url);
      await ready;
      result = { count: xw?.size ?? 0 };
    } else {
      if (ready) await ready;
      const coll = new Set<string>(args?.inCollection ?? []);
      switch (op) {
        case "setShared":
          sharedEntries = args.entries;
          sharedBarcodes = new Map(Object.entries(args.barcodes ?? {}));
          rebuildPriv();
          result = true;
          break;
        case "setPrivate":
          privEntries = args.entries;
          rebuildPriv();
          result = true;
          break;
        case "search":
          result = typed(args.query, args.opts ?? {}, coll);
          break;
        case "matchReading":
          result = matchReading(args.reading, coll);
          break;
        case "get":
          result = (args.keys as string[]).map((k) => byKey.get(k) ?? priv.entries.find((e) => e.key === k) ?? null);
          break;
        case "similar":
          result = similar(args.key, coll);
          break;
        case "likeThis": {
          const w = byKey.get(args.key) ?? priv.entries.find((e) => e.key === args.key);
          result = w && xw ? suggestFrom(w, args.answers as TasteAnswers, xw.entries, coll) : [];
          break;
        }
        case "draft": {
          // Built the first time it's needed: indexing 50K wineries takes a moment.
          if (!drafter && dataset) {
            const t = dataset.tables, rc = (dataset as Dataset & { regionCountry?: number[] }).regionCountry ?? [];
            drafter = new Drafter({ wineries: t.winery, grapes: t.grape, regions: t.region.map((name, i) => ({ name, country: t.country[rc[i]] ?? "" })) });
          }
          result = (drafter?.draft(args.words) ?? null) satisfies Draft | null;
          break;
        }
        case "barcode": {
          const c = String(args.code), bare = c.replace(/^0+/, "");
          const key = sharedBarcodes.get(c) ?? sharedBarcodes.get(bare) ?? barcodes.get(c) ?? barcodes.get(bare);
          result = key ? byKey.get(key) ?? priv.entries.find((e) => e.key === key) ?? null : null;
          break;
        }
        case "estimate":
          result = xw ? estimate(args.wine, xw.entries) : null;
          break;
        case "complete":
          result = complete(args.field, args.typed, args.country);
          break;
        case "criteria":
          result = criteria(args);
          break;
        case "facets":
          result = facets();
          break;
        default:
          throw new Error(`unknown op ${op}`);
      }
    }
    self.postMessage({ id, result });
  } catch (e) {
    self.postMessage({ id, error: e instanceof Error ? e.message : String(e) });
  }
};
