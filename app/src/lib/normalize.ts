// Text normalization shared by search and matching. Mirrors xwines_match.py in the repo root,
// where these rules were tuned against the full X-Wines dataset.

// Short connecting words that appear in many names and say nothing about which wine it is.
export const STOPWORDS = new Set([
  "de", "des", "du", "la", "le", "les", "l", "d", "di", "del", "della", "dei", "da", "do", "dos",
  "das", "y", "e", "et", "and", "the", "of", "von", "vom", "der", "den", "st", "san", "santa",
]);

// Words that tell sibling wines apart. If the query has one word of a group and the wine has a
// different one (Branco vs Tinto, Spätlese vs Kabinett), they are different wines.
export const CONFLICT_GROUPS: Set<string>[] = [
  ["red", "rouge", "rosso", "tinto", "white", "blanc", "blanche", "bianco", "branco", "blanco", "weiss",
    "rose", "rosado", "rosato", "orange"],
  ["brut", "extra", "nature", "zero", "demi", "sec", "dry", "trocken", "halbtrocken", "feinherb", "dulce",
    "doux", "sweet", "amabile", "dolce", "lieblich"],
  ["kabinett", "spatlese", "auslese", "beerenauslese", "trockenbeerenauslese", "eiswein"],
  ["crianza", "reserva", "riserva", "reserve", "gran", "superiore", "classico"],
  ["ruby", "tawny", "vintage", "lbv", "colheita"],
].map((g) => new Set(g));

// Words found on all kinds of labels: quality tiers, "estate", "old vines", appellation words. They
// may confirm a wine but must not pick it: the producer and the cuvée name do that ("Chianti Classico
// Riserva Fontodi" is a Fontodi, not any Chianti Classico Riserva).
export const GENERIC = new Set([
  "reserva", "riserva", "reserve", "gran", "crianza", "classico", "superiore", "seleccion", "selection",
  "selezione", "especial", "special", "speciale", "cuvee", "vieilles", "vignes", "old", "vine", "vines", "estate", "premier",
  "cru", "private", "limited", "edition", "single", "vineyard", "barrel", "select", "family", "doc", "docg", "aoc", "igt",
  "denominacion", "origen", "origine", "controlee", "appellation", "denominazione", "origini", "controllata", "garantita",
  "indicazione", "geografica", "tipica", "protetta", "protegee", "aop", "igp", "dop", "qualitatswein", "pradikatswein", "cosecha", "vino", "vin", "wine", "winery", "bodega",
  "bodegas", "cantina", "chateau", "domaine", "mas", "tenuta", "azienda", "agricola", "weingut", "quinta", "fattoria",
]);

// Grape aliases that are also everyday label words.
export const GRAPE_EXCLUDE = new Set(["blanc", "noir", "rose", "tinto", "branco", "bianco", "rosso"]);

/** Lowercase, strip accents, niqqud and punctuation: "Château d'Yquem" -> "chateau d yquem". */
export function norm(text: string | null | undefined): string {
  return (text ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^0-9a-z\u05d0-\u05ea]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function tokens(text: string | null | undefined): string[] {
  const n = norm(text);
  return n ? n.split(" ").filter((t) => !STOPWORDS.has(t)) : [];
}

/** rapidfuzz `fuzz.ratio`: 100 * (1 - indel distance / total length). */
export function ratio(a: string, b: string): number {
  if (a === b) return 100;
  const la = a.length, lb = b.length;
  if (!la || !lb) return 0;
  // Longest common subsequence, one row at a time.
  let prev = new Uint16Array(lb + 1);
  let cur = new Uint16Array(lb + 1);
  for (let i = 1; i <= la; i++) {
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      cur[j] = ca === b.charCodeAt(j - 1) ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    }
    [prev, cur] = [cur, prev];
  }
  return (200 * prev[lb]) / (la + lb);
}

/** How well a query word matches a wine's word (0-100). */
export function wordSim(q: string, c: string): number {
  if (q === c) return 100;
  if (q.length <= 2 || c.length <= 2) return 0; // "ya" is not a misreading of "yao": too short to tell
  if (q.length >= 3 && c.startsWith(q)) return 95;
  if (c.length >= 5 && q.startsWith(c) && q.length - c.length <= 1) return 90; // plural / stray letter
  const r = ratio(q, c);
  return r >= 75 ? r : 0;
}

/** Penalty units for disagreement between query words and a wine's words (see CONFLICT_GROUPS). */
export function conflicts(q: string[], w: string[]): number {
  const qs = new Set(q), ws = new Set(w);
  let n = 0;
  for (const g of CONFLICT_GROUPS) {
    const qg = [...qs].filter((t) => g.has(t));
    const wg = [...ws].filter((t) => g.has(t));
    if (qg.length && wg.length && !qg.some((t) => ws.has(t))) n += 1;
    else if (qg.length && !wg.length) n += 0.4; // people leave words out; they rarely add wrong ones
  }
  const small = (s: Set<string>) => [...s].filter((t) => /^\d{1,3}$/.test(t)); // 10 / 20 Years, not vintages
  const qn = small(qs), wn = small(ws);
  if (qn.length && wn.length && !qn.some((t) => wn.includes(t))) n += 1;
  return n;
}

export const COLOURS = new Set(["red", "white", "rose", "sparkling"]);

export function colourOf(type: string | null | undefined): string {
  return norm(type).split(" ")[0] ?? "";
}
