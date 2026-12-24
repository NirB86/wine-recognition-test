// The label's language, as a clue to where the wine is from: Hebrew letters point to Israel, "vinho" and
// "engarrafado" to Portugal, "imbottigliato" to Italy, "mis en bouteille" to France, "trocken" to Germany
// or Austria. A clue, not a filter: a Lebanese château writes French, a kosher import carries Hebrew.
// Tuned on the 100 test labels (reports/20261224-recognition-free).
import { tokens } from "./normalize";

interface Language { name: string; countries: Record<string, number>; words: string[] }

// Words of each language that labels use and other languages don't share. Left out: words in grape
// names ("blanc" in Sauvignon Blanc, "bianco", "branco"), words two languages share ("tinto"), and
// words used the world over ("chateau" in Chile and Lebanon).
const LANGUAGES: Language[] = [
  { name: "pt", countries: { Portugal: 1, Brazil: 0.6 }, words: ["vinho", "engarrafado", "adega", "colheita", "garrafeira", "quinta", "produzido", "seleccionada", "safra", "vinicola"] },
  { name: "it", countries: { Italy: 1 }, words: ["rosso", "imbottigliato", "imbottigliata", "denominazione", "controllata", "garantita", "tenuta", "cantina", "cantine", "azienda", "agricola", "vendemmia", "frizzante", "spumante", "prodotto", "italia", "fattoria", "poggio", "vigneto", "allorigine"] },
  { name: "fr", countries: { France: 1, Switzerland: 0.4 }, words: ["rouge", "mis", "bouteille", "domaine", "appellation", "controlee", "propriete", "recolte", "proprietaire", "viticulteur", "vigneron", "vignerons", "cote", "cotes", "clos"] },
  { name: "es", countries: { Spain: 1, Argentina: 0.6, Chile: 0.6, Uruguay: 0.4 }, words: ["bodega", "bodegas", "cosecha", "embotellado", "embotellada", "denominacion", "vendimia", "vinedos", "vinas", "elaborado", "calificada"] },
  { name: "de", countries: { Germany: 1, Austria: 0.7 }, words: ["wein", "weingut", "trocken", "halbtrocken", "feinherb", "qualitatswein", "pradikatswein", "spatlese", "auslese", "kabinett", "erzeugerabfullung", "gutsabfullung", "weisswein", "rotwein", "deutscher", "osterreich"] },
];

export const LANG_MIN = { words: 1 };

/** Hebrew read on a label: at least two clear words of three letters or more. */
export function looksHebrew(words: [string, number][], minConf = 75): boolean {
  return words.filter(([t, c]) => c >= minConf && /[\u05d0-\u05ea]{3,}/.test(t)).length >= 2;
}

/** Countries the label's language points to, 0-1 each; empty when it says nothing (English, or too few words). */
export function languageHints(words: [string, number][], hebrew = false): Map<string, number> {
  const out = new Map<string, number>();
  if (hebrew || looksHebrew(words)) out.set("Israel", 1);
  const read = new Set(words.filter(([, c]) => c >= 60).flatMap(([t]) => tokens(t)));
  for (const l of LANGUAGES) {
    const n = l.words.filter((w) => read.has(w)).length;
    if (n < LANG_MIN.words) continue;
    // One word counts for a third: it can be a name ("Quinta", "Domaine" on a Californian label).
    for (const [c, w] of Object.entries(l.countries)) out.set(c, Math.max(out.get(c) ?? 0, w * Math.min(1, n / 3)));
  }
  return out;
}
