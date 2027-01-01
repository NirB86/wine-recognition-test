/// <reference lib="webworker" />
// Holds the X-Wines dataset (100K wines) and answers searches off the main thread.

import { SAME_WINE } from "./sameWine";
import { placeOf, type Place } from "./place";
import { expand, type Dataset } from "./dataset";
import { estimate } from "./estimate";
import { Matcher, inRegion, type SearchOptions, type WineEntry } from "./matcher";
import { colourOf, norm } from "./normalize";
import { areaOf } from "./areas";
import { hasHebrew, readHebrew, setCountries } from "./hebrewNames";
import { suggestFrom, type TasteAnswers } from "./suggest";
import { Drafter, type Draft } from "./draftWine";
import type { Learned } from "./learned";
import { both as bothIn, matchReading as matchIn, prefsFrom, type Prefs, type PrefsArgs } from "./recognize";

import { ISO, tk } from "./i18n";

setCountries(ISO);
import type { ScoredEntry } from "./recognize";
export type { ScoredEntry };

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
/** Built the first time it's needed: indexing 50K wineries takes a moment. */
function getDrafter(): Drafter | null {
  if (!drafter && dataset) {
    const t = dataset.tables, rc = (dataset as Dataset & { regionCountry?: number[] }).regionCountry ?? [];
    drafter = new Drafter({ wineries: t.winery, grapes: t.grape, regions: t.region.map((name, i) => ({ name, country: t.country[rc[i]] ?? "" })) });
  }
  return drafter;
}
let barcodes = new Map<string, string>(); // barcode -> wine key (from Open Food Facts)

async function load(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load wine list (${res.status})`);
  const d: Dataset = await res.json();
  const entries = expand(d).filter((e) => !SAME_WINE[e.key]); // one wine under two names: the kept one (lib/sameWine.ts)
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
  // A wine merged into another: its old key still opens it (links, friends' shared wines).
  for (const [old, id] of Object.entries(d.moved ?? {})) {
    const e = byKey.get(`x:${id}`);
    if (e) byKey.set(`x:${old}`, e);
  }
  for (const [old, key] of Object.entries(SAME_WINE)) {
    const e = byKey.get(key);
    if (e) byKey.set(old, e);
  }
}

/** A search typed in Hebrew: as typed (private wines with Hebrew names), and read into the wine list's names. */
let learned: Learned = {};
const find = (key: string) => byKey.get(key) ?? priv.entries.find((e) => e.key === key);
const ctx = () => ({ xw, priv, learned, find });
let basePrefs: PrefsArgs = {}; // friends' wines, your countries, home country (App.tsx)
const both = (query: string, opts: SearchOptions, prefs: Prefs) => bothIn(ctx(), query, opts, prefs);

// Words in a Hebrew search that name no wine: "wine", "winery", kosher, sizes.
const FILLER_HE = new Set(["יין", "יינות", "יקב", "יקבי", "כשר", "מל", "של", "בקבוק"]);

function typed(query: string, opts: SearchOptions, prefs: Prefs): ScoredEntry[] {
  const inCollection = prefs.mine;
  if (!hasHebrew(query)) return both(query, opts, prefs);
  const h = readHebrew(query);
  const asTyped = both(query, opts, prefs);
  let read: ScoredEntry[] = [];
  const hOpts: SearchOptions = { ...opts, region: h.region, country: h.country ?? opts.country, countryWeight: h.country ? 10 : opts.countryWeight, type: h.type ?? opts.type };
  // A word it doesn't know ("שבא" in "שבא קברנה") is most likely the wine's own name: a wine whose
  // Hebrew name holds every typed word then comes before wines found by the known words alone.
  const unknown = norm(query).split(" ").some((w) => hasHebrew(w) && w.length >= 2 && !FILLER_HE.has(w) && (() => { const r = readHebrew(`${w} `); return !r.text && !r.region && !r.country && !r.type; })());
  if (h.text) read = both(h.text, hOpts, prefs);
  // Just a place or colour lists wines from there; with a name it doesn't know ("יקב בדיקה אדום") those
  // wines are only browsing, never a match, so they score too low to be offered as "is it this one?".
  else if (h.region || h.country || h.type) read = inPlace(hOpts, inCollection).map((e) => (unknown ? { ...e, score: Math.min(e.score, 30) } : e));
  const top = Math.max(0, ...read.map((e) => e.score));
  const typedFirst = unknown ? asTyped.filter((e) => e.recall >= 99).map((e) => ({ ...e, score: Math.max(e.score, top + 1) })) : [];
  const best = new Map<string, ScoredEntry>();
  for (const e of [...read, ...asTyped, ...typedFirst]) if (!best.has(e.key) || best.get(e.key)!.score < e.score) best.set(e.key, e);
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

function criteria(c: { type?: string; country?: string; grape?: string; n?: number; areas?: string[] }) {
  if (!xw) return { count: 0, results: [] as WineEntry[] };
  const g = c.grape ? norm(c.grape) : "";
  const pool = g ? (byGrape.get(g) ?? []).map((i) => xw!.entries[i]) : xw.entries;
  const res = pool.filter((e) =>
    (!c.type || colourOf(e.type) === colourOf(c.type) || (c.type === "Fortified" && e.type === "Dessert/Port")) &&
    (!c.country || e.country === c.country) &&
    // areas inside the country ("Where in France?"): by the wine's region, or its name when blank
    (!c.areas || c.areas.includes(areaOf(e.country, e.region, e.name))));
  // Best known first: a starting point should be a wine you can find in a shop.
  // A wine mostly of that grape before a blend that has a little of it.
  const main = (e: WineEntry) => (g && e.grapes.length && norm(e.grapes[0]) === g ? (e.grapes.length === 1 ? 2 : 1) : 0);
  res.sort((a, b) => main(b) - main(a) || (b.pop ?? 0) - (a.pop ?? 0));
  return { count: res.length, results: res.slice(0, c.n ?? 10) };
}

// A place's stars: the kinds of wine it makes most of (among those asked about), and for each its
// best-rated bottles, one per producer. "In Burgundy, you have to try Pinot Noir and Chardonnay."
function stars(c: { country: string; areas?: string[]; kinds: { id: string; type: string; grape?: string }[] }) {
  if (!xw) return [];
  const here = xw.entries.filter((e) => e.country === c.country && (!c.areas || c.areas.includes(areaOf(e.country, e.region, e.name))));
  const out = c.kinds.map((k) => {
    const g = k.grape ? norm(k.grape) : "";
    const of = here.filter((e) => colourOf(e.type) === colourOf(k.type) && (!g || (e.grapes.length > 0 && norm(e.grapes[0]) === g)));
    const seen = new Set<string>();
    const best = of.filter((e) => (e.q ?? 0) >= 400 && (e.pop ?? 0) >= 6).sort((a, b) => (b.q ?? 0) - (a.q ?? 0))
      .filter((e) => !seen.has(e.winery) && !!seen.add(e.winery)).slice(0, 30);
    return { id: k.id, count: of.length, best };
  });
  return out.filter((k) => k.count >= 10 && k.best.length > 0).sort((a, b) => b.count - a.count);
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
  // wine countries: enough wines in the list to buy local (a handful of English or Japanese wines
  // isn't a wine shop's shelf); Lebanon makes far more than the list knows
  const wineCountries = [...countries].filter(([c, n]) => n >= 100 || c === "Lebanon").map(([c]) => c);
  return { countries: sorted(countries), grapes: sorted(grapes), wineCountries };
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
      const prefs = prefsFrom({ ...basePrefs, ...args?.prefs }, coll);
      switch (op) {
        case "setShared":
          sharedEntries = args.entries;
          sharedBarcodes = new Map(Object.entries(args.barcodes ?? {}));
          rebuildPriv();
          result = true;
          break;
        case "setLearned":
          learned = args.learned;
          result = true;
          break;
        case "setPrefs":
          basePrefs = args;
          result = true;
          break;
        case "setPrivate":
          privEntries = args.entries;
          rebuildPriv();
          result = true;
          break;
        case "search":
          result = typed(args.query, args.opts ?? {}, prefs);
          break;
        case "matchReading":
          result = matchIn(ctx(), args.reading, prefs);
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
        case "draft":
          result = (getDrafter()?.draft(xw ? xw.unglue(args.words) : args.words) ?? null) satisfies Draft | null;
          break;
        case "place": {
          // A wine saved with no region or country: from its name, else its winery's wines (lib/place.ts).
          const words = `${args.winery} ${args.name}`.split(/\s+/).filter(Boolean).map((t: string) => [t, 100] as [string, number]);
          const d = getDrafter()?.draft(xw ? xw.unglue(words) : words) ?? null;
          result = placeOf(args.winery, d, [...(xw?.entries ?? []), ...sharedEntries]) satisfies Place | null;
          break;
        }
        case "moved":
          result = [...Object.entries(dataset?.moved ?? {}).map(([old, id]) => [`x:${old}`, `x:${id}`]), ...Object.entries(SAME_WINE)];
          break;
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
        case "stars":
          result = stars(args);
          break;
        case "criteria":
          result = criteria(args);
          break;
        case "shopWineries":
          // producers with wines in the Israeli supermarket price files (origin 5)
          result = [...new Set((xw?.entries ?? []).filter((e) => e.origin === 5 && e.winery).map((e) => e.winery))];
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
