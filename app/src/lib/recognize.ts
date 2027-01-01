// Matching what was read or typed against your wines and the wine list. Kept apart from the worker so
// the same code runs in the app, in unit tests and in the offline recognition check (scripts).
import type { Matcher, SearchOptions, WineEntry } from "./matcher";
import { hasHebrew, readHebrew } from "./hebrewNames";
import type { LabelReading } from "./types";
import { labelWords, recall, type Learned } from "./learned";
import { COLOURS, GENERIC, colourOf, norm, tokens } from "./normalize";
import { SAME_WINE } from "./sameWine";
import { languageHints, looksHebrew } from "./labelLanguage";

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
  return onceEach(out).slice(0, opts.limit ?? 8);
}

/** The same wine listed twice in the wine list (341 X-Wines pairs: same winery, same name): shown once, the
 * better-scored first. Left as two it made a tie, "Not sure. Is it one of these?" over two identical rows. */
export function onceEach<T extends WineEntry>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((e) => {
    if (e.source !== "xwines") return true;
    if (SAME_WINE[e.key]) return false; // listed again under another name (lib/sameWine.ts)
    const id = `${norm(e.winery)}|${norm(e.name)}|${e.type}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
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

/** A foreign wine is offered for a label with Hebrew on it only when it matches at least this well. */
export const HEBREW_LABEL = { foreignMin: 80, nameOnlyMin: 40 };

export function matchReading(ctx: Ctx, r: LabelReading, prefs: Prefs): ScoredEntry[] {
  const seen = matchSeen(ctx, r, prefs);
  if (!r.onDevice) return seen;
  const hits = ctx.xw ? wineryOnLabel(ctx.xw, colourOnLabel(seen, r.readerWords ?? []), r.readerWords ?? []) : seen;
  if (r.hebrewSeen || r.hebrewOnly || looksHebrew(r.readerWords ?? [])) return israeliFirst(ctx, r, prefs, hits, HEBREW_LABEL.foreignMin);
  // A name alone can be a word on a foreign label too ("Cuvée Alexander"): foreign wines that match fairly well stay.
  return israeliNameRead(ctx, r) ? israeliFirst(ctx, r, prefs, hits, HEBREW_LABEL.nameOnlyMin) : hits;
}

/**
 * The winery's own name found on the label, also inside words run together ("TOECORMONS", "DESTHER"),
 * puts its wines above near ties from wineries not read at all ("Martinez Palacios" over "Martinez
 * Lacuesta" when "Lacuesta" isn't on the label). Tuned on the saved scans: reports/20261230-winery-read.
 */
export const WINERY_SEEN = { bonus: 5 };
const LABEL_WORDS = new Set(["grand", "saint", "sainte", "royal", "reserve", "riserva", "reserva", "cuvee", "tradition", "vieilles", "vignes", "noble", "superieur", "superiore", "classico", "premium", "selection", "family", "estate", "wines", "vineyards", "cellars", "sweet", "fruity", "natural", "serve", "enjoy"]);
function wineryOnLabel(m: Matcher, hits: ScoredEntry[], words: [string, number][]): ScoredEntry[] {
  if (!WINERY_SEEN.bonus || hits.length < 2 || !words.length) return hits;
  const toks = new Set(words.flatMap(([t]) => tokens(t)));
  const joined = [...toks].join("");
  const found = (t: string) => toks.has(t) || (t.length >= 5 && joined.includes(t));
  const places = placeWords(m);
  const own = (e: ScoredEntry) => producerWords(e.winery).filter((t) => !/^\d/.test(t));
  // The leading wine's winery is on the label too: nothing to settle ("Altano" read with "Symington").
  const leadOwn = own(hits[0]);
  if (leadOwn.length && leadOwn.every(found)) return hits;
  // Words the leading wine's own name explains ("Visionary" in "Taylors The Visionary"), on every label
  // ("Grand" of "Grand vin") or naming a place or grape ("Argentina Mendoza") prove nothing about a winery.
  const lead = new Set(tokens(`${hits[0].winery} ${hits[0].name}`));
  const readGrapes = m.grapesIn([...toks]);
  const out = hits.map((e) => {
    const need = own(e);
    const telling = need.filter((t) => t.length >= 5 && !lead.has(t) && !LABEL_WORDS.has(t) && !places.has(t));
    // Not a wine of another grape than the one read ("Fiano" when the label says Negroamaro).
    const g = m.grapesIn(tokens(e.name));
    const grapeOk = !readGrapes.size || !g.size || [...g].some((x) => readGrapes.has(x));
    // And some of the wine's own name read too, not only its winery ("Serve" in "serve at 16°C" alone isn't Serve's Terra Romana).
    const nameRead = tokens(e.name).some((t) => t.length >= 4 && !GENERIC.has(t) && !need.includes(t) && toks.has(t));
    return e !== hits[0] && grapeOk && nameRead && telling.length && need.every(found) ? { ...e, score: Math.min(100, e.score + WINERY_SEEN.bonus) } : e;
  });
  return out.sort((a, b) => b.score - a.score);
}

/**
 * The colour written on the label ("ROSADO", "SPUMANTE", "BIANCO"): wines of another colour step back
 * (a Peñascal rosado espumoso over the Peñascal Tempranillo). Tuned on the saved scans: reports/20261230-winery-read.
 */
export const COLOUR_SEEN = { penalty: 5 };
const COLOUR_WORDS: Record<string, string> = {
  red: "red", rosso: "red", tinto: "red", rouge: "red", rot: "red", rotwein: "red", tinta: "red",
  white: "white", bianco: "white", blanco: "white", blanc: "white", weiss: "white", weisswein: "white", branco: "white", bianca: "white",
  rose: "rose", rosado: "rose", rosato: "rose", roze: "rose",
  sparkling: "sparkling", spumante: "sparkling", espumoso: "sparkling", cava: "sparkling", champagne: "sparkling", cremant: "sparkling",
  prosecco: "sparkling", frizzante: "sparkling", sekt: "sparkling", brut: "sparkling", mousseux: "sparkling", espumante: "sparkling",
};
function colourOnLabel(hits: ScoredEntry[], words: [string, number][]): ScoredEntry[] {
  if (!COLOUR_SEEN.penalty || hits.length < 2) return hits;
  const read = new Set(words.filter(([, c]) => c >= 60).flatMap(([t]) => tokens(t)).map((t) => COLOUR_WORDS[t]).filter(Boolean));
  read.delete("sparkling"); // "brut rosé", "rosado espumoso": the list calls them one or the other
  if (read.size !== 1) return hits;
  const out = hits.map((e) => {
    const c = colourOf(e.type);
    return COLOURS.has(c) && !read.has(c) ? { ...e, score: e.score - COLOUR_SEEN.penalty } : e;
  });
  return out.sort((a, b) => b.score - a.score);
}

/** An Israeli winery's name read in full and with confidence ("CARMEL", "BARKAN"): an Israeli label, Hebrew read or not. */
function israeliNameRead(ctx: Ctx, r: LabelReading): boolean {
  if (!ctx.xw || !r.readerWords?.length) return false;
  const read = new Set(r.readerWords.filter(([, c]) => c >= 80).flatMap(([t]) => tokens(t)));
  return israeliWineries(ctx.xw).some((w) => read.has(w.name));
}

/**
 * Hebrew on the label: an Israeli wine (or one of yours). Wines from elsewhere stay only when they match
 * well; the rest of the list is filled with Israeli wines matching any of the words read, or left short.
 * Before, an unknown Israeli label brought Italian and Spanish wines sharing a stray word.
 */
/** The colour read in Hebrew ("גשם אדום"), as the wine list's names write it ("Geshem Red"), only alongside a
 * name: it tells one line's wines apart (Neve Red, Neve White, Neve Rosé) and alone would match any red. */
const colourWord = (he: { text?: string; type?: string }) => (he.text && he.type && he.type !== "Dessert" ? he.type : "");

function israeliFirst(ctx: Ctx, r: LabelReading, prefs: Prefs, hits: ScoredEntry[], foreignMin: number): ScoredEntry[] {
  const local = (e: ScoredEntry) => e.country === "Israel" || e.source === "private" || prefs.mine.has(e.key) || (!e.country && hasHebrew(e.name));
  const kept = hits.filter((e) => local(e) || e.score >= foreignMin);
  const words = r.readerWords ?? [];
  const latin = words.filter(([t]) => !hasHebrew(t));
  const he = readHebrew(words.filter(([t]) => hasHebrew(t)).map(([t]) => t).join(" "), { misread: true });
  const q = [...new Set([ctx.xw?.readerQuery(latin) ?? "", ctx.priv.readerQuery(words), he.text, colourWord(he)].join(" ").split(" ").filter(Boolean))].join(" ");
  const more = q ? both(ctx, q, { limit: 5, country: "Israel", countryWeight: 10, region: he.region }, prefs).filter(local) : [];
  const out = new Map<string, ScoredEntry>();
  for (const e of [...kept, ...more]) if ((out.get(e.key)?.score ?? -1) < e.score) out.set(e.key, e);
  // An Israeli winery's name read with one letter wrong ("CARMEY", "BARKAM"): its wines, ranked by the words read.
  const m = ctx.xw;
  if (m && q) {
    const read = [...new Set(latin.filter(([, c]) => c >= 60).flatMap(([t]) => tokens(t)))].filter((t) => t.length >= 5);
    const near = israeliWineries(m).filter((w) => read.some((t) => t !== w.name && t[0] === w.name[0] && oneOff(t, w.name)));
    if (near.length && near.length <= 2)
      for (const w of near)
        for (const i of w.wines) {
          const e = m.entries[i];
          const score = Math.min(100, m.scoreOf(`${q} ${w.name}`, i) + PRODUCER.bonus + nearBonus(e, prefs));
          if ((out.get(e.key)?.score ?? -1) < score) out.set(e.key, { ...e, score, recall: m.recallOf(q, i) });
        }
  }
  // Its own name read in full ("VINO" for Carmel Vino), not only the winery's ("Carmel Ridge Red").
  const have = new Set(words.filter(([, c]) => c >= 60).flatMap(([t]) => tokens(t)));
  for (const [k, e] of out) {
    const w = producerWords(e.winery);
    const own = tokens(e.name).filter((t) => !/[\u05d0-\u05ea]/.test(t) && !w.includes(t));
    if (own.length && own.every((t) => have.has(t))) out.set(k, { ...e, score: Math.min(100, e.score + PRODUCER.nameRead) });
  }
  return [...out.values()].sort((a, b) => b.score - a.score).slice(0, 5);
}

/** Israeli wineries named by one word of five letters or more ("carmel", "barkan", "dalton"), with their wines. */
const israeliCache = new WeakMap<Matcher, { name: string; wines: number[] }[]>();
function israeliWineries(m: Matcher): { name: string; wines: number[] }[] {
  let l = israeliCache.get(m);
  if (l) return l;
  const by = new Map<string, number[]>();
  m.entries.forEach((e, i) => {
    if (e.country !== "Israel") return;
    const need = producerWords(e.winery);
    if (need.length !== 1 || need[0].length < 5) return;
    const w = by.get(need[0]); if (w) w.push(i); else by.set(need[0], [i]);
  });
  l = [...by].map(([name, wines]) => ({ name, wines }));
  israeliCache.set(m, l);
  return l;
}
/** Two words one letter apart: one changed, added or left out. */
export function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}

/** The wines of each winery (by name and country), for the cuvée-number step. */
const wineryCache = new WeakMap<Matcher, Map<string, number[]>>();
function wineriesOf(m: Matcher): Map<string, number[]> {
  let by = wineryCache.get(m);
  if (by) return by;
  by = new Map();
  m.entries.forEach((e, i) => { const k = `${e.winery}|${e.country}`; const l = by!.get(k); if (l) l.push(i); else by!.set(k, [i]); });
  wineryCache.set(m, by);
  return by;
}

/**
 * A cuvée number read ("#8", "No. 5", "N°3"): among the wineries at the top of the list, the wine with that
 * number in its name ("Dadá Art 8" for a Finca Las Moras label with "#8") goes above that winery's others.
 */
function withNumber(ctx: Ctx, r: LabelReading, hits: ScoredEntry[]): ScoredEntry[] {
  const m = ctx.xw;
  if (!m || !hits.length || !r.readerWords?.length) return hits;
  const nums = new Set(r.readerWords.filter(([, c]) => c >= 80).map(([t]) => /^(?:#|n[o°º]\.?)\s*(\d{1,2})$/i.exec(t.trim())?.[1]).filter((x): x is string => !!x));
  if (!nums.size) return hits;
  const by = wineriesOf(m);
  const out = new Map(hits.map((h) => [h.key, h]));
  const tops = new Map<string, number>();
  for (const h of hits) if (h.score >= hits[0].score - 10 && h.source !== "private") { const k = `${h.winery}|${h.country}`; if (!tops.has(k)) tops.set(k, h.score); }
  for (const [k, top] of [...tops].slice(0, 3))
    for (const i of by.get(k) ?? []) {
      const e = m.entries[i];
      if (!tokens(e.name).some((t) => nums.has(t))) continue;
      const score = Math.min(100, top + PRODUCER.number);
      if ((out.get(e.key)?.score ?? -1) < score) out.set(e.key, { ...e, score, recall: out.get(e.key)?.recall ?? 50 });
    }
  return [...out.values()].sort((a, b) => b.score - a.score).slice(0, Math.max(5, hits.length));
}

function matchSeen(ctx: Ctx, r: LabelReading, prefs: Prefs): ScoredEntry[] {
  const hits = r.onDevice ? withNumber(ctx, r, matchWords(ctx, r, prefs)) : matchWords(ctx, r, prefs);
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
// A producer read in full, but by words that also name a place or sit on many labels ("Jerez", "Produit
// de France"), or by a name many producers share: a label word, not the producer.
const nameUse = new WeakMap<Matcher, Map<string, number>>();
function wordsInNames(m: Matcher): Map<string, number> {
  let use = nameUse.get(m);
  if (use) return use;
  use = new Map();
  for (const e of m.entries) for (const t of new Set(tokens(`${e.name} ${e.region ?? ""}`))) use.set(t, (use.get(t) ?? 0) + 1);
  nameUse.set(m, use);
  return use;
}
/** Producers read: the ones a label word alone can't explain, the most specific first, at most three. */
export const PRODUCER_PICK = { shared: 4, inNames: 40, keep: 3 };
function pickProducers(m: Matcher, byWord: Map<string, Producer[]>, found: Producer[]): Producer[] {
  const names = wordsInNames(m);
  // How many producers carry all of this one's words ("Real Tesoro": one; "Vineyards": dozens).
  const sharing = (p: Producer) => {
    let n = 0;
    for (const l of byWord.values()) for (const o of l) if (p.need.every((t) => o.need.includes(t))) n++;
    return n;
  };
  const named = found
    .filter((p, k) => found.indexOf(p) === k)
    .map((p) => ({ p, n: sharing(p) }))
    .filter(({ p, n }) => n <= PRODUCER_PICK.shared * p.need.length && !p.need.every((t) => (names.get(t) ?? 0) - p.wines.length >= PRODUCER_PICK.inNames));
  // "Latour" inside "Louis Latour", "Valle" inside "Valle Colchagua": the longer name read says more.
  const longest = named.filter(({ p }) => !named.some(({ p: o }) => o !== p && o.need.length > p.need.length && p.need.every((t) => o.need.includes(t))));
  return longest.sort((a, b) => b.p.need.length - a.p.need.length || a.n - b.n).slice(0, PRODUCER_PICK.keep).map(({ p }) => p);
}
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
      const ok = distinctive(need) && !need.every((t) => common.has(t)) && !(e.origin && LABEL_PHRASE.test(e.winery));
      p = { need: ok ? need : [], wines: [] };
      seen.set(key, p);
      if (ok) { const l = byWord!.get(need[0]); if (l) l.push(p); else byWord!.set(need[0], [p]); }
    }
    if (p.need.length) p.wines.push(i);
  });
  producerCache.set(m, byWord);
  return byWord;
}

/** Label text typed as the winery in some added wines (only those: real ones are "Vinícola Hermann", "The Wine Society") ("Grand vin de Bordeaux", "Vin rouge",
 * "Appellation Bordeaux Contrôlé"): words on every label, never a producer read. */
const LABEL_PHRASE = /^(grand )?vin\b|^vino?\b|^vinho\b|appell?ation|contr[oô]l[ée]e?|\bproduit\b|^(red|white|rosé) wine$/i;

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
export const PRODUCER = { bonus: 8, number: 5, nameRead: 2 };

function withProducers(ctx: Ctx, hits: ScoredEntry[], words: [string, number][], prefs: Prefs, lang: Map<string, number>): ScoredEntry[] {
  const m = ctx.xw;
  if (!m || !words.length || !PRODUCER.bonus) return hits;
  const read = [...new Set(words.filter(([, c]) => c >= 60).flatMap(([t]) => tokens(t)))];
  const have = new Set(read);
  const byWord = producers(m);
  const found: Producer[] = [];
  for (const t of read)
    for (const p of byWord.get(t) ?? []) if (p.need.every((w) => have.has(w)) && !found.includes(p)) found.push(p);
  // Several producers read at once: a noisy reading, where a whole name can appear by chance. Keep the
  // specific ones (before, more than three meant none, and "Vineyards", "Valle" hid "EMILIANA").
  const picked = found.length <= 3 ? found : pickProducers(m, byWord, found);
  if (!picked.length) return hits;
  const q = m.readerQuery(words);
  const out = new Map(hits.map((h) => [h.key, h]));
  for (const p of picked) {
    // The producer's wines, ranked among themselves by the words read (the cuvée's name), lifted above
    // wines matched only by stray letters.
    const scored = p.wines.map((i) => {
      const e = m.entries[i];
      // Its own name read in full ("VINO" for Carmel Vino), not only the producer's ("Carmel Ridge Red").
      const own = tokens(e.name).filter((t) => !/[\u05d0-\u05ea]/.test(t) && !p.need.includes(t));
      const full = own.length > 0 && own.every((t) => have.has(t)) ? PRODUCER.nameRead : 0;
      const s = m.scoreOf(q, i) + PRODUCER.bonus + nearBonus(e, prefs) + LANGUAGE.points * (lang.get(e.country) ?? 0) + full;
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
      const q2 = [...new Set([ownWords, listWords, he.text, colourWord(he)].join(" ").split(" ").filter(Boolean))].join(" ");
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
  // The producer Claude read, when it names a winery in the list ("Peñascal", "Château Dubory"): that
  // winery's wines come first, as for a producer read in full on the phone (reports/20261231-ai-misses).
  const said: [string, number][] = [r.producer, r.wine_name].filter((s): s is string => !!s?.trim()).map((s) => [s, 100]);
  const lifted = said.length ? withProducers(ctx, best, said, prefs, new Map()) : best;
  return readFitsFirst(nameExplained(lifted, r), r);
}

/**
 * Of near-tied wines, the one whose name explains every word of the name Claude read comes first, the rest a
 * step behind: "Gran Mascota Cabernet Sauvignon" read, Gran Mascota and La Mascota both reached 100, and the
 * cheaper wine was offered first ("Gran" is in one name only). A step of NAME_READ.step points keeps it
 * recommended, not certain.
 */
export const NAME_READ = { near: 5, step: 6 };
function nameExplained(hits: ScoredEntry[], r: LabelReading): ScoredEntry[] {
  if (hits.length < 2 || !r.wine_name?.trim()) return hits;
  const top = hits[0].score;
  const near = hits.filter((e) => e.score > top - NAME_READ.near);
  if (near.length < 2) return hits;
  const read = tokens(r.wine_name).filter((t) => t.length >= 3 && !/^\d+$/.test(t));
  if (!read.length) return hits;
  const explains = (e: ScoredEntry) => { const own = new Set(tokens(`${e.winery} ${e.name}`)); return read.every((t) => own.has(t)); };
  const full = near.filter(explains);
  if (full.length !== 1) return hits;
  const best = full[0];
  return [{ ...best, score: top }, ...hits.filter((e) => e !== best).map((e) => ({ ...e, score: Math.min(e.score, top - NAME_READ.step) }))]
    .sort((a, b) => b.score - a.score);
}

/**
 * Wines that contradict the country, colour or grapes Claude read step back: a producer's Fiano when the label
 * says Negroamaro, its Shiraz-Merlot when it says Chardonnay (reports/20261231-ai-misses).
 */
export const READ_FIT = { penalty: 15, country: 5 };
const STILL = new Set(["red", "white", "rosé"]);
const COUNTRY_SAME: Record<string, string> = { usa: "united states", "united states of america": "united states", us: "united states", uk: "united kingdom" };
const countryOf = (s: string | null | undefined) => { const c = (s ?? "").trim().toLowerCase(); return COUNTRY_SAME[c] ?? c; };
function readFitsFirst(hits: ScoredEntry[], r: LabelReading): ScoredEntry[] {
  if (!READ_FIT.penalty || hits.length < 2) return hits;
  const type = (r.wine_type ?? "").toLowerCase().replace(/^rose$/, "rosé");
  const grapes = new Set((r.grapes ?? []).map((g) => g.toLowerCase()));
  const country = countryOf(r.country);
  // The list's own country can be wrong (a French Pinot Noir filed under Switzerland): a smaller step back.
  const off = (e: ScoredEntry) => {
    let p = 0;
    if (country && e.country && countryOf(e.country) !== country) p += READ_FIT.country;
    const et = (e.type ?? "").toLowerCase().replace(/^rose$/, "rosé");
    const eg = e.grapes.map((g) => g.toLowerCase());
    if ((STILL.has(type) && STILL.has(et) && et !== type) || (grapes.size > 0 && eg.length > 0 && !eg.some((g) => grapes.has(g)))) p += READ_FIT.penalty;
    return p;
  };
  return hits.map((e) => { const p = off(e); return p ? { ...e, score: e.score - p } : e; }).sort((a, b) => b.score - a.score);
}

