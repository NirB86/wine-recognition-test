// The compact wines.json format written by scripts/build_dataset.py.
import { withAppellation } from "./appellations";
import type { WineEntry } from "./matcher";

export interface Dataset {
  count: number;
  tables: Record<"winery" | "region" | "country" | "type" | "grape" | "food" | "body" | "acidity" | "elaborate", string[]>;
  cols: {
    id: number[]; name: string[]; winery: number[]; region: number[]; country: number[]; type: number[];
    grapes: number[][]; food: number[][]; abv: (number | null)[]; body: number[]; acidity: number[];
    elaborate: number[]; vintages: number[][];
    origin?: number[]; // 0 X-Wines, 1 Wine Enthusiast, 2 Open Food Facts (scripts/add_sources.py), 4 Israeli list (scripts/add_israeli.py), 5 Israeli supermarkets (scripts/add_supermarket.ts), 6 OU kosher guide, 7 Royal Wine catalogue (scripts/add_kosher.py)
    pop?: number[]; // how well known: round(log2(1 + ratings in X-Wines)), 0-15 (scripts/add_popularity.py)
    q?: number[]; // how highly rated: mean X-Wines rating x 100, 0 when few ratings (scripts/add_quality.py)
  };
  barcodes?: Record<string, number>; // Open Food Facts barcode -> wine id
  moved?: Record<string, number>; // wine id merged into another (scripts/merge_off_twins.py) -> that wine's id
}

/** A spirit, not a wine: distilled ("Grappa di Nebbiolo", "Marc d'Alsace", 40%). */
const SPIRIT = /\b(grappa|eau[- ]de[- ]vie|marc d[e'’]|brandy|aguardente|bagaceira|acquavite|cognac|armagnac|vodka|whisk(?:e)?y)\b/i;
export const isSpirit = (name: string, abv: number | null | undefined) => SPIRIT.test(name) || (abv ?? 0) > 23;

/**
 * The list's alcohol when it can be true, else null (the page then shows "—"): not the number in the name
 * ("Flor do Tua Superior 17" at 17%), not 14.5% for a Riesling Brut, not over 16.5% for a still wine that
 * isn't fortified (a Moscatel do Douro at 17% is).
 */
const FORTIFIED = /\b(moscatel|muscat|licoroso|liquoroso|fortif|vin doux|vdn|port|porto|sherry|jerez|madeira|marsala|banyuls|maury|rivesaltes|pineau|ratafia|liqueur|amarone|recioto)\b/i;
export function plausibleAbv(name: string, type: string, abv: number | null | undefined): number | null {
  if (abv == null || abv <= 0) return abv ?? null;
  if (new RegExp(`(^|\\D)${String(abv).replace(".", "\\.")}(\\D|$)`).test(name) && abv >= 15) return null;
  if (type === "Sparkling" && abv > 14) return null;
  if ((type === "Red" || type === "White" || type === "Rosé") && abv > 16.5 && !FORTIFIED.test(name)) return null;
  return abv;
}

export function expand(d: Dataset): WineEntry[] {
  const t = d.tables, c = d.cols;
  const out: WineEntry[] = [];
  for (let i = 0; i < d.count; i++) {
    if (isSpirit(c.name[i], c.abv[i])) continue; // grappa, marc, brandy: filed as "Dessert" wines in X-Wines
    const k = out.length;
    out[k] = {
      key: `x:${c.id[i]}`, source: "xwines", xid: c.id[i], name: c.name[i], winery: t.winery[c.winery[i]],
      country: t.country[c.country[i]], region: t.region[c.region[i]], type: t.type[c.type[i]],
      grapes: c.grapes[i].map((g) => t.grape[g]), vintages: c.vintages[i], abv: plausibleAbv(c.name[i], t.type[c.type[i]], c.abv[i]),
      body: t.body[c.body[i]], acidity: t.acidity[c.acidity[i]], food: c.food[i].map((f) => t.food[f]),
      elaborate: t.elaborate[c.elaborate[i]],
    };
    const o = c.origin?.[i];
    if (o && o !== 3 && o <= 8) out[k].origin = o as WineEntry["origin"]; // 3 is only the shared list, never this file
    if (c.pop?.[i]) out[k].pop = c.pop[i];
    if (c.q?.[i]) out[k].q = c.q[i];
    out[k] = withAppellation(out[k]); // one-grape appellations: Chablis is Chardonnay (lib/appellations.ts)
  }
  return out;
}

