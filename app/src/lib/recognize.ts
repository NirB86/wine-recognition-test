// Matching what was read or typed against your wines and the wine list. Kept apart from the worker so
// the same code runs in the app, in unit tests and in the offline recognition check (scripts).
import type { Matcher, SearchOptions, WineEntry } from "./matcher";
import { hasHebrew, readHebrew } from "./hebrewNames";
import type { LabelReading } from "./types";
import { labelWords, recall, type Learned } from "./learned";
import { GENERIC, tokens } from "./normalize";
import { languageHints } from "./labelLanguage";

export interface ScoredEntry extends WineEntry {
  score: number;
  recall: number;
}
export interface Ctx {
  xw: Matcher | null;
  priv: Matcher;
  /** Words read on labels you (or others) confirmed (lib/learned.ts). */
  learned?: Learned;
  /** A wine by key, from either list. */
  find?: (key: string) => WineEntry | undefined;
}

/** What makes a wine more likely to be the one in your hand, beyond the words read. */
export interface Prefs {
  /** Wines in your collection. */
  mine: Set<string>;
  /** Wines your friends tasted or shared. */
  friends: Set<string>;
  /** The country you most likely shop in (Israel when the app is in Hebrew), or null. */
  home: string | null;
  /** Points for the best-known wine (tuning; see POP). */
  pop?: number;
}
export interface PrefsArgs { friends?: string[]; home?: string | null; pop?: number }
export function prefsFrom(a: PrefsArgs | undefined, mine: Set<string>): Prefs {
  return { mine, friends: new Set(a?.friends ?? []), home: a?.home ?? null, pop: a?.pop };
}

// Points added on top of the word match (0-100): each small, so together they settle near ties and
// never put a wine whose words were barely read above one that was clearly read. Tuned on the 100 test
// labels (reports/20261224-recognition-free). Preferring the countries you drink most was tried and
// dropped: those countries have the most wines, so it raised the wrong ones.
export const BONUS = { mine: 3, friends: 2, pop: 3, home: 1 };

export function nearBonus(e: WineEntry, prefs: Prefs): number {
  let b = 0;
  if (prefs.mine.has(e.key)) b += BONUS.mine; // already in your collection
  else if (prefs.friends.has(e.key)) b += BONUS.friends; // a friend has had it
  b += (prefs.pop ?? BONUS.pop) * ((e.pop ?? 0) / 15); // well known: more people buy it
  if (prefs.home && e.country === prefs.home) b += BONUS.home; // from where you live
  return b;
}

/** Search both lists. `boost`: points for a wine on top of its words (a clue like the label's language);
 *  with it, more candidates are scored so a wine just outside the first few can move up. */
export function both(ctx: Ctx, query: string, opts: SearchOptions, prefs: Prefs, boost?: (e: WineEntry) => number): ScoredEntry[] {
  const { xw, priv } = ctx;
  const out: ScoredEntry[] = [];
  for (const m of [priv, xw]) {
    if (!m) continue;
    for (const h of m.search(query, { ...opts, limit: (opts.limit ?? 8) + (boost ? 25 : 4) })) {
      const e = m.entries[h.index];
      out.push({ ...e, score: Math.min(100, h.score + nearBonus(e, prefs) + (boost?.(e) ?? 0)), recall: h.recall });
    }
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, opts.limit ?? 8);
}

const placeCache = new WeakMap<Matcher, Set<string>>();
/** Words of the list's grape, region and country names. */
function placeWords(m: Matcher | null): Set<string> {
  if (!m) return new Set();
  let s = placeCache.get(m);
  if (!s) {
    s = new Set();
    const seen = new Set<string>();
    for (const e of m.entries)
      for (const name of [e.region, e.country, ...e.grapes])
        if (name && !seen.has(name)) { seen.add(name); for (const t of tokens(name)) s.add(t); }
    placeCache.set(m, s);
  }
  return s;
}

export function matchReading(ctx: Ctx, r: LabelReading, prefs: Prefs): ScoredEntry[] {
  const hits = matchWords(ctx, r, prefs);
  if (!r.onDevice || !ctx.learned || !ctx.find || !r.readerWords?.length) return hits;
  // A label read like this before, and confirmed: that wine, scored by how much of it was read again.
  // Distinctive: used by fewer than about 700 wines' names (a word it doesn't know at all counts too),
  // and not part of a grape, region or country name ("oregon", "pinot", "noir" are on many labels).
  const places = placeWords(ctx.xw);
  const rare = (w: string) => !places.has(w) && (!ctx.xw || ctx.xw.rarity(w) >= 5);
  const seen = recall(labelWords(r.readerWords), ctx.learned, rare);
  if (!seen.length) return hits;
  const out = new Map(hits.map((h) => [h.key, h]));
  for (const s of seen) {
    const e = out.get(s.key) ?? ctx.find(s.key);
    if (!e) continue;
    const score = Math.min(100, s.score + nearBonus(e, prefs));
    const old = out.get(s.key);
    out.set(s.key, { ...e, score: Math.max(score, old?.score ?? 0), recall: old?.recall ?? 100 });
  }
  return [...out.values()].sort((a, b) => b.score - a.score).slice(0, Math.max(5, hits.length));
}

/** Points for wines from the country the label's language points to (lib/labelLanguage.ts), at full strength. */
export const LANGUAGE = { points: 8 };

// A producer read in full ("CARMEL"): its wines come up even when stray letters read around it
// ("ya jar yao") each match some other wine's name as well. The producer is the surest word on a label.
interface Producer { need: string[]; wines: number[] }
const producerCache = new WeakMap<Matcher, Map<string, Producer[]>>();
function producers(m: Matcher): Map<string, Producer[]> {
  let byWord = producerCache.get(m);
  if (byWord) return byWord;
  byWord = new Map();
  // Not a grape or country name ("Merlot", "Chile"). A region's name is allowed: "Carmel" is both.
  const common = new Set<string>();
  for (const e of m.entries) for (const n of [e.country, ...e.grapes]) for (const t of tokens(n)) common.add(t);
  const seen = new Map<string, Producer>();
  m.entries.forEach((e, i) => {
    const key = `${e.winery}|${e.country}`;
    let p = seen.get(key);
    if (!p) {
      // Its own words: not Hebrew (the name in brackets), not generic ("winery", "bodega"), not a place or grape.
      const need = producerWords(e.winery);
      const ok = distinctive(need) && !need.every((t) => common.has(t));
      p = { need: ok ? need : [], wines: [] };
      seen.set(key, p);
      if (ok) { const l = byWord!.get(need[0]); if (l) l.push(p); else byWord!.set(need[0], [p]); }
    }
    if (p.need.length) p.wines.push(i);
  });
  producerCache.set(m, byWord);
  return byWord;
}

/** A producer's own words: not Hebrew (the name in brackets), not generic ("winery", "bodega", "château"). */
function producerWords(winery: string): string[] {
  return [...new Set(tokens(winery).filter((t) => !/[\u05d0-\u05ea]/.test(t) && !GENERIC.has(t) && !/\d/.test(t)))];
}
/** Enough to tell a producer by: one word of five letters or more ("carmel"), none under four ("Château de la Tour" is just "tour"). */
const distinctive = (need: string[]) => need.length > 0 && need.every((t) => t.length >= 4) && need.some((t) => t.length >= 5);

/** Was this producer's name read in full (its distinctive words, as read with some confidence)? */
export function producerRead(winery: string, words: [string, number][]): boolean {
  const need = producerWords(winery);
  const have = new Set(words.filter(([, c]) => c >= 60).flatMap(([t]) => tokens(t)));
  return distinctive(need) && need.every((t) => have.has(t));
}

/** Points for a producer's wines when its whole name was read (tuned: reports/20261224-recognition-free). */
export const PRODUCER = { bonus: 5 };

function withProducers(ctx: Ctx, hits: ScoredEntry[], words: [string, number][], prefs: Prefs, lang: Map<string, number>): ScoredEntry[] {
  const m = ctx.xw;
  if (!m || !words.length || !PRODUCER.bonus) return hits;
  const read = [...new Set(words.filter(([, c]) => c >= 60).flatMap(([t]) => tokens(t)))];
  const have = new Set(read);
  const byWord = producers(m);
  const found: Producer[] = [];
  for (const t of read)
    for (const p of byWord.get(t) ?? []) if (p.need.every((w) => have.has(w)) && !found.includes(p)) found.push(p);
  // Several producers read at once: a noisy reading, where a whole name can appear by chance. Leave it.
  if (!found.length || found.length > 3) return hits;
  const q = m.readerQuery(words);
  const out = new Map(hits.map((h) => [h.key, h]));
  for (const p of found) {
    // The producer's wines, ranked among themselves by the words read (the cuvée's name), lifted above
    // wines matched only by stray letters.
    const scored = p.wines.map((i) => {
      const e = m.entries[i];
      const s = m.scoreOf(q, i) + PRODUCER.bonus + nearBonus(e, prefs) + LANGUAGE.points * (lang.get(e.country) ?? 0);
      return { ...e, score: Math.min(100, s), recall: m.recallOf(q, i) };
    }).sort((a, b) => b.score - a.score).slice(0, 5);
    for (const e of scored) if ((out.get(e.key)?.score ?? -1) < e.score) out.set(e.key, e);
  }
  return [...out.values()].sort((a, b) => b.score - a.score).slice(0, Math.max(5, hits.length));
}

function matchWords(ctx: Ctx, r: LabelReading, prefs: Prefs): ScoredEntry[] {
  const { xw, priv } = ctx;
  const opts: SearchOptions = {
    country: r.country || null, type: r.wine_type === "unknown" ? null : r.wine_type, grapes: r.grapes, limit: 5,
  };
  // Words read on the phone: drop the noise (words with nothing like them in either list), then a plain
  // search, which does best with them (reports/20261222-ocr).
  if (r.onDevice) {
    // Clue 1, the text: the words read, and a producer read in full. Clue 2, the label's language.
    const lang = languageHints(r.readerWords ?? [], r.hebrewSeen);
    const boost = (e: WineEntry) => LANGUAGE.points * (lang.get(e.country) ?? 0);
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
      lang.set("Israel", 1);
      return withProducers(ctx, both(ctx, q2 || r.wine_name, { limit: 5, region: he.region, country: where, countryWeight: where ? 10 : 2 }, prefs, boost),
        latin, prefs, lang);
    }
    return withProducers(ctx, both(ctx, q || r.wine_name, { limit: 5 }, prefs, boost), r.readerWords ?? [], prefs, lang);
  }
  let best = both(ctx, `${r.producer} ${r.wine_name}`, { ...opts, coverageWeight: 0.7 }, prefs);
  if (!best.length || best[0].score < 90) {
    const text = (r.visible_text ?? []).join(" ").slice(0, 300);
    const alt = text.trim() ? both(ctx, text, { ...opts, coverageWeight: 0.35 }, prefs) : [];
    if (alt.length && (!best.length || alt[0].score > best[0].score)) best = alt;
  }
  return best;
}

