// Fuzzy wine search: a TypeScript port of xwines_match.py (tuned in the recognition test).
// No ML: words are matched exactly, by prefix ("tillu" -> "tilleuls") or with small typos,
// weighted by how rare each word is, with penalties for sibling-wine conflicts.

import { COLOURS, GRAPE_EXCLUDE, colourOf, conflicts, norm, ratio, tokens, wordSim, GENERIC } from "./normalize";

export interface WineEntry {
  key: string; // "x:<WineID>" for X-Wines, "p:<id>" for private wines
  source: "xwines" | "private";
  xid?: number;
  /** Where a catalogue wine comes from: 1 Wine Enthusiast, 2 Open Food Facts; X-Wines when absent. */
  origin?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; // 3: shared by people using the app (community.sql); 4: Israeli list (scripts/add_israeli.py); 5: Israeli supermarkets (scripts/add_supermarket.ts); 6: OU kosher guide, 7: Royal Wine catalogue (scripts/add_kosher.py)
  name: string;
  winery: string;
  country: string;
  region: string;
  type: string;
  grapes: string[];
  vintages: number[];
  abv?: number | null;
  body?: string;
  acidity?: string;
  food?: string[];
  elaborate?: string;
  /** How well known (0-15, from its number of ratings in X-Wines): settles near ties. */
  pop?: number;
  /** How highly wine drinkers rate it: mean X-Wines rating x 100 (465 = 4.65 of 5); absent with few ratings. */
  q?: number;
}

export interface SearchOptions {
  limit?: number;
  /** Share of the score for finding every query word in the wine (high for typing, lower for labels). */
  coverageWeight?: number;
  country?: string | null;
  type?: string | null;
  grapes?: string[];
  excludeKeys?: Set<string>;
  /** A region asked for by name (a Hebrew search for "גליל"): wines from there come first. */
  region?: string | null;
  /** How much a wine from opts.country counts (2: a hint read off a label; a typed country counts more). */
  countryWeight?: number;
}

/** Whether a wine's region is, or lies in, the named one ("Upper Galilee" for "Galilee"). */
export const inRegion = (wineRegion: string, region: string) => ` ${norm(wineRegion)} `.includes(` ${norm(region)} `);

export interface Hit {
  index: number;
  score: number;
  recall: number;
}

const GENERIC_CAP = 0.5; // most a generic word's rarity adds
export const SHORT_CAP = { value: 3 }; // most a two- or three-letter word's rarity adds
const GENERIC_SHARE = 0.3; // a generic word's share in precision
const ADDED_PENALTY = 2; // score points; enough to settle near ties, not to hide a better-read wine
const MAX_SET = 20000; // ignore words this common when picking candidates (e.g. "red")

/** Short words that join the words of a name: "Château du Bory", "Abadia de Aragon". */
const JOINING = new Set(["de", "du", "di", "da", "do", "la", "le", "el", "et", "al", "di", "del", "des", "dei", "der", "die", "das", "den", "von", "van", "les", "los", "las", "san", "val", "and", "the", "und", "sur", "aux"]);

export class Matcher {
  readonly entries: WineEntry[];
  private full: string[][];
  private wordIndex = new Map<string, number[]>();
  private sortedWords: string[];
  private grapes = new Map<string, string[][]>();
  private nameGrapes = new Map<number, Set<string>>();

  constructor(entries: WineEntry[], grapeNames?: string[]) {
    this.entries = entries;
    this.full = entries.map((e) => tokens(`${e.winery} ${e.name}`));
    this.full.forEach((toks, i) => {
      for (const t of new Set(toks)) {
        const list = this.wordIndex.get(t);
        if (list) list.push(i);
        else this.wordIndex.set(t, [i]);
      }
    });
    this.sortedWords = [...this.wordIndex.keys()].sort();
    const names = grapeNames ?? [...new Set(entries.flatMap((e) => e.grapes))];
    for (const g of names) {
      for (const alias of g.split("/")) {
        const t = tokens(alias);
        if (t.length && t.join(" ").length > 4 && !(t.length === 1 && GRAPE_EXCLUDE.has(t[0]))) {
          const list = this.grapes.get(t[0]) ?? [];
          if (!list.some((x) => x.join(" ") === t.join(" "))) list.push(t);
          this.grapes.set(t[0], list);
        }
      }
    }
  }

  get size() {
    return this.entries.length;
  }

  /**
   * Words read off a label by the phone's text reader, cleaned for searching: noise goes ("We ea Es fll"),
   * words the wine list knows stay, and near-misses are corrected to the listed word ("meursauet" -> "meursault").
   * words: [text, reader's confidence 0-100].
   */
  readerQuery(words: [string, number][], minConf = 60): string {
    const out: string[] = [];
    for (const [text, conf] of words) {
      for (const t of tokens(text)) {
        if (/^\d+$/.test(t)) continue;
        if (this.wordIndex.has(t)) {
          // A listed word: keep it, but a two-letter one only when the reader is sure ("il", "al" are mostly noise).
          if (t.length >= 3 || conf >= minConf) out.push(t);
          continue;
        }
        // Words run together (the label reader can lose the spaces in small print): "abadiadearagon".
        const parts = t.length >= 9 ? this.split(t) : null;
        if (parts) { out.push(...parts.filter((w) => w.length >= 3)); continue; }
        // Not listed: keep it as read when it looks like a misreading of a listed word (the search
        // corrects it itself); drop it when nothing in the list is close (noise such as "fll", "ea").
        if (t.length >= 4 && this.hasNear(t)) out.push(t);
      }
    }
    return [...new Set(out)].join(" ");
  }

  /** The reader's words with runs cut apart ("ROSSOCLASSICOSUPERIORE" -> ROSSO CLASSICO SUPERIORE), as read otherwise. */
  unglue(words: [string, number][]): [string, number][] {
    return words.flatMap(([text, conf]) => {
      const t = tokens(text);
      if (t.length !== 1 || t[0].length < 9 || this.wordIndex.has(t[0])) return [[text, conf]];
      const parts = this.split(t[0]);
      if (!parts) return [[text, conf]];
      // Keep the reader's capitals: cut the original at the same lengths when it has no accents to shift them.
      let at = 0;
      const same = text.length === t[0].length;
      return parts.map((p) => [same ? text.slice(at, (at += p.length)) : p, conf] as [string, number]);
    });
  }

  /**
   * A run of words without spaces, cut into listed words (two letters or more), at most one piece of four
   * letters or more not listed but close to a listed word (misread). Longer pieces preferred; null when
   * it can't be cut so. "chateaudubory" -> chateau du bory; "chianticassico" -> chianti cassico.
   */
  split(t: string): string[] | null {
    // The best cut; if its misread piece isn't close to any listed word, that piece is ruled out and the
    // next best cut is tried (a few times at most: each check runs through the whole word list).
    const banned = new Set<string>();
    for (let tries = 0; tries < 4; tries++) {
      const cut = this.bestCut(t, banned);
      if (!cut) return null;
      if (cut.odd && !this.hasNear(cut.odd)) { banned.add(cut.odd); continue; }
      return cut.parts.length >= 2 && cut.parts.length <= 6 ? cut.parts : null;
    }
    return null;
  }

  private bestCut(t: string, banned: Set<string>): { parts: string[]; odd: string } | null {
    const n = t.length;
    // best[i][u]: best cut of t[0..i) using u unlisted pieces: score, and where the last piece starts.
    const best: { score: number; from: number; odd: boolean }[][] = Array.from({ length: n + 1 }, () => []);
    best[0][0] = { score: 0, from: -1, odd: false };
    for (let i = 0; i < n; i++)
      for (let u = 0; u <= 1; u++) {
        const at = best[i][u];
        if (!at) continue;
        for (let j = i + 2; j <= Math.min(n, i + 20); j++) {
          const w = t.slice(i, j);
          // Two-letter pieces only as joining words; three-letter ones when common in the list; longer
          // ones when in at least two wines (single odd words such as "ragon" cut anything up).
          const count = this.wordIndex.get(w)?.length ?? 0;
          const listed = w.length === 2 ? JOINING.has(w) : w.length === 3 ? JOINING.has(w) || count >= 20 : count >= 2;
          if (!listed && (u > 0 || w.length < 4 || banned.has(w))) continue;
          const odd = !listed;
          const nu = u + (odd ? 1 : 0);
          const score = at.score + (listed ? w.length * w.length : w.length) - 1;
          if (!best[j][nu] || best[j][nu].score < score) best[j][nu] = { score, from: i, odd };
        }
      }
    // Prefer a cut with no misread piece.
    for (const u of [0, 1]) {
      if (!best[n][u]) continue;
      const parts: string[] = [];
      let odd = "";
      for (let j = n, k = u; j > 0; ) {
        const b = best[j][k];
        parts.unshift(t.slice(b.from, j));
        if (b.odd) { odd = parts[0]; k--; }
        j = b.from;
      }
      return { parts, odd };
    }
    return null;
  }

  private hasNear(t: string): boolean {
    for (const w of this.sortedWords) {
      if (Math.abs(w.length - t.length) > 2) continue;
      if (w.startsWith(t) || ratio(t, w) >= 75) return true;
    }
    return false;
  }

  rarity(word: string): number {
    const n = this.wordIndex.get(word)?.length ?? 0;
    return Math.log((this.entries.length + 1) / (n + 1));
  }

  /** How much a word counts: rare words most; generic label words (Reserva, Classico…) barely. */
  private weightOf(word: string): number {
    if (GENERIC.has(word)) return 1 + Math.min(this.rarity(word), GENERIC_CAP);
    // Two or three letters: mostly misread fragments on a phone ("ya", "jar"), which look rare only
    // because few names hold them. Counted, but never as much as a real name (reports/20261224-recognition-free).
    if (word.length <= 3) return 1 + Math.min(this.rarity(word), SHORT_CAP.value);
    return 1 + this.rarity(word);
  }

  grapesIn(toks: string[]): Set<string> {
    const found = new Set<string>();
    toks.forEach((t, i) => {
      for (const g of this.grapes.get(t) ?? []) {
        if (g.every((w, k) => toks[i + k] === w)) found.add(g.join(" "));
      }
    });
    return found;
  }

  private wineGrapes(i: number): Set<string> {
    let g = this.nameGrapes.get(i);
    if (!g) {
      g = this.grapesIn(tokens(this.entries[i].name));
      this.nameGrapes.set(i, g);
    }
    return g;
  }

  private prefixWords(word: string): string[] {
    const out: string[] = [];
    if (word.length < 3) return out;
    let lo = 0, hi = this.sortedWords.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.sortedWords[mid] < word) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo; i < this.sortedWords.length && this.sortedWords[i].startsWith(word); i++) {
      out.push(this.sortedWords[i]);
      if (out.length > 400) break;
    }
    return out;
  }

  /** Real words close to a misspelled one ("trote" -> "trotte"). */
  private fuzzyWords(word: string): string[] {
    if (word.length < 3 || this.wordIndex.has(word)) return [];
    const scored: [string, number][] = [];
    for (const w of this.sortedWords) {
      if (Math.abs(w.length - word.length) > 2) continue;
      const r = ratio(word, w);
      if (r >= 75) scored.push([w, r]);
    }
    return scored.sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x[0]);
  }

  private candidates(q: string[], place?: (i: number) => boolean): number[] {
    // Each wine gets the rarity of every query word it contains; the best few hundred are scored fully.
    const weight = new Map<number, number>();
    for (const t of q) {
      const words = new Set([t, ...this.prefixWords(t), ...this.fuzzyWords(t)]);
      const seen = new Set<number>();
      for (const w of words) {
        const list = this.wordIndex.get(w);
        if (!list || (list.length > MAX_SET && q.length > 1)) continue;
        const add = this.weightOf(w);
        for (const i of list) {
          if (seen.has(i)) continue;
          seen.add(i);
          weight.set(i, (weight.get(i) ?? 0) + add);
        }
      }
    }
    // Wines from an asked-for place stay in the running even when the words are common ("Merlot").
    if (place) for (const [i, w] of weight) if (place(i)) weight.set(i, w + 50);
    return [...weight.entries()].sort((a, b) => b[1] - a[1]).slice(0, 400).map((x) => x[0]);
  }

  private score(q: string[], i: number, coverageWeight: number): [number, number] {
    const w = this.full[i];
    if (!q.length || !w.length) return [0, 0];
    let num = 0, den = 0;
    for (const t of q) {
      const weight = this.weightOf(t); // a word in no wine at all weighs the most
      let best = 0;
      for (const c of w) best = Math.max(best, wordSim(t, c));
      num += weight * best;
      den += weight;
    }
    const recall = num / den;
    // Precision: how much of the wine's name was read. Generic words count less here too.
    let matched = 0, total = 0;
    for (const c of w) {
      const cw = GENERIC.has(c) ? GENERIC_SHARE : 1;
      total += cw;
      if (q.some((t) => wordSim(t, c) >= 80)) matched += cw;
    }
    const precision = (100 * matched) / total;
    return [coverageWeight * recall + (1 - coverageWeight) * precision, recall];
  }

  /** One wine's word score for a query, as search() gives it before country, colour and grape checks. */
  scoreOf(query: string, index: number): number {
    const s = this.score(tokens(query), index, 0.85)[0] - 15 * conflicts(tokens(query), this.full[index]);
    return Math.round(Math.min(s, 100) * 10) / 10;
  }

  /** How fully the query is found in one wine (0-100). */
  recallOf(query: string, index: number): number {
    return this.score(tokens(query), index, 1)[1];
  }

  search(query: string, opts: SearchOptions = {}): Hit[] {
    const q = tokens(query);
    if (!q.length) return [];
    const cw = opts.coverageWeight ?? 0.85;
    const qGrapes = this.grapesIn(q);
    for (const g of opts.grapes ?? []) for (const a of g.split("/")) this.grapesIn(tokens(a)).forEach((x) => qGrapes.add(x));
    const qColour = colourOf(opts.type);
    const qCountry = norm(opts.country);
    const qRegion = opts.region ?? "";
    const place = qRegion || (qCountry && (opts.countryWeight ?? 2) > 2)
      ? (i: number) => (!qRegion || inRegion(this.entries[i].region, qRegion)) && (!qCountry || norm(this.entries[i].country) === qCountry)
      : undefined;
    const out: Hit[] = [];
    for (const i of this.candidates(q, place)) {
      const e = this.entries[i];
      if (opts.excludeKeys?.has(e.key)) continue;
      let [s, recall] = this.score(q, i, cw);
      if (qCountry && norm(e.country) === qCountry) s += opts.countryWeight ?? 2;
      if (qRegion && inRegion(e.region, qRegion)) s += 10;
      const wColour = colourOf(e.type);
      if (qColour && qColour === wColour) s += 1;
      else if (COLOURS.has(qColour) && COLOURS.has(wColour)) s -= 8;
      s -= 15 * conflicts(q, this.full[i]);
      if (e.origin) s -= ADDED_PENALTY; // near ties go to X-Wines, which knows more about each wine
      if (qGrapes.size) {
        const wg = this.wineGrapes(i);
        if (wg.size && ![...wg].some((g) => qGrapes.has(g))) s -= 12;
      }
      out.push({ index: i, score: Math.round(Math.min(s, 100) * 10) / 10, recall });
    }
    out.sort((a, b) => b.score - a.score || this.full[a.index].length - this.full[b.index].length);
    return out.slice(0, opts.limit ?? 8);
  }
}
