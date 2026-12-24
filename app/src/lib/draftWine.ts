// When a scan finds no wine, the private-wine form is filled in from the words read on the label:
// a known region (and so its country), the colour, grapes, a known producer, and what is left as
// the wine's name. Label boilerplate (Denominazione di Origine…, Reserva, 75 cl, 13% vol) is dropped.
import { GENERIC, norm, STOPWORDS } from "./normalize";

export interface DraftTables {
  wineries: string[];
  regions: { name: string; country: string }[];
  grapes: string[];
}
export interface Draft { name: string; producer: string; region: string; country: string; type: string; grapes: string[] }

const COLOUR: [RegExp, string][] = [
  [/^(spumante|sparkling|brut|cava|prosecco|cremant|champagne|sekt|espumante|mousseux)$/, "Sparkling"],
  [/^(rose|rosato|rosado)$/, "Rosé"],
  [/^(rosso|red|rouge|tinto|rot|rotwein)$/, "Red"],
  [/^(bianco|white|blanc|blanco|branco|weiss|weisswein)$/, "White"],
];
const COUNTRY_WORDS: Record<string, string> = {
  italia: "Italy", italy: "Italy", france: "France", espana: "Spain", spain: "Spain", portugal: "Portugal",
  deutschland: "Germany", germany: "Germany", osterreich: "Austria", austria: "Austria", chile: "Chile",
  argentina: "Argentina", australia: "Australia", israel: "Israel", greece: "Greece", hellas: "Greece",
  usa: "United States", california: "United States", "new zealand": "New Zealand", "south africa": "South Africa",
};
// Words printed on labels that are neither name nor producer.
const NOISE = new Set(["product", "produce", "prodotto", "imbottigliato", "bottled", "mis", "bouteille", "embotellado",
  "contains", "sulfites", "solfiti", "sulfitos", "vol", "alc", "ml", "cl", "lt", "estd", "since", "dal", "anno", "annata",
  "vendemmia", "cosecha", "millesime", "vintage", "fine", "wines", "vini", "vins", "vinos"]);

/** Words that say what a wine is, not who made it: never enough on their own to name a producer. */
const notProducer = (k: string) => GENERIC.has(k) || STOPWORDS.has(k) || NOISE.has(k) || /^\d+$/.test(k) || !!COUNTRY_WORDS[k] || COLOUR.some(([re]) => re.test(k));
const title = (w: string) => (/^[\p{Lu}\d'’-]+$/u.test(w) && w.length > 2 ? w[0] + w.slice(1).toLowerCase() : w);

export class Drafter {
  private regionByKey = new Map<string, { name: string; country: string }>();
  private grapeByKey = new Map<string, string>();
  private wineriesByWord = new Map<string, string[]>();

  constructor(t: DraftTables) {
    for (const r of t.regions) {
      const k = norm(r.name);
      if (k.length >= 4 && !this.regionByKey.has(k)) this.regionByKey.set(k, r);
    }
    for (const g of t.grapes) { const k = norm(g); if (k.length >= 4) this.grapeByKey.set(k, g); }
    for (const w of t.wineries) {
      // Index each winery by its rarest-looking word: its longest distinctive word.
      const ws = norm(w).split(" ").filter((x) => x.length >= 4 && !notProducer(x));
      const key = ws.sort((a, b) => b.length - a.length)[0];
      if (!key) continue;
      const l = this.wineriesByWord.get(key);
      if (l) l.push(w); else this.wineriesByWord.set(key, [w]);
    }
  }

  draft(words: [string, number][]): Draft {
    // Confident words, cleaned, each once, in label order.
    const seen = new Set<string>();
    const ws = words
      .filter(([, c]) => c >= 70)
      .map(([t]) => t.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ""))
      .filter((t) => /\p{L}{2,}/u.test(t) && !seen.has(norm(t)) && seen.add(norm(t)));
    const keys = ws.map(norm);
    const used = new Set<number>();
    const out: Draft = { name: "", producer: "", region: "", country: "", type: "", grapes: [] };

    // Region: the longest known region found as consecutive words (up to four).
    let best: { at: number; len: number; r: { name: string; country: string } } | null = null;
    for (let i = 0; i < keys.length; i++)
      for (let len = Math.min(4, keys.length - i); len >= 1; len--) {
        const r = this.regionByKey.get(keys.slice(i, i + len).join(" "));
        if (r && (!best || len > best.len)) { best = { at: i, len, r }; break; }
      }
    if (best) {
      out.region = best.r.name; out.country = best.r.country;
      for (let k = best.at; k < best.at + best.len; k++) used.add(k);
    }
    keys.forEach((k, i) => {
      if (COUNTRY_WORDS[k]) { out.country ||= COUNTRY_WORDS[k]; used.add(i); }
      const colour = COLOUR.find(([re]) => re.test(k));
      if (colour) { out.type ||= colour[1]; used.add(i); }
      const g = this.grapeByKey.get(k);
      if (g && !out.grapes.includes(g)) { out.grapes.push(g); used.add(i); }
    });

    // Producer: a known winery whose distinctive words are all on the label.
    const have = new Set(keys);
    let producer = "", producerWords: string[] = [];
    keys.forEach((k) => {
      for (const w of this.wineriesByWord.get(k) ?? []) {
        const need = norm(w).split(" ").filter((x) => !notProducer(x));
        if (need.length && need.every((x) => have.has(x)) && need.join(" ").length > producerWords.join(" ").length) { producer = w; producerWords = need; }
      }
    });
    if (producer) {
      out.producer = producer;
      keys.forEach((k, i) => producerWords.includes(k) && used.add(i));
    } else {
      // Not in the list: a name printed with the year the house was founded ("Ippolito 1845",
      // "Since 1902 Rossi") is the producer. Years before 1950 are never a vintage on a bottle for sale.
      const raw = words.filter(([, c]) => c >= 70).map(([t]) => t.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ""));
      for (let j = 0; j < raw.length && !out.producer; j++) {
        const y = Number(raw[j]);
        if (!/^1[5-9]\d\d$/.test(raw[j]) || y >= 1950) continue;
        for (const n of [j - 1, j + 1]) {
          const k = norm(raw[n] ?? "");
          const at = keys.indexOf(k);
          if (k.length >= 3 && at >= 0 && !used.has(at) && !notProducer(k)) {
            out.producer = n < j ? `${title(raw[n])} ${raw[j]}` : `${title(raw[n])}`;
            used.add(at);
            break;
          }
        }
      }
    }

    // Name: what is left, without boilerplate, at most five words.
    out.name = ws
      .filter((_, i) => !used.has(i))
      .filter((w) => { const k = norm(w); return !GENERIC.has(k) && !STOPWORDS.has(k) && !NOISE.has(k) && !/\d/.test(k) && k.length >= 2; })
      .slice(0, 5).map(title).join(" ");
    return out;
  }
}
