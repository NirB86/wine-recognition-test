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

export function expand(d: Dataset): WineEntry[] {
  const t = d.tables, c = d.cols;
  const out: WineEntry[] = new Array(d.count);
  for (let i = 0; i < d.count; i++) {
    out[i] = {
      key: `x:${c.id[i]}`, source: "xwines", xid: c.id[i], name: c.name[i], winery: t.winery[c.winery[i]],
      country: t.country[c.country[i]], region: t.region[c.region[i]], type: t.type[c.type[i]],
      grapes: c.grapes[i].map((g) => t.grape[g]), vintages: c.vintages[i], abv: c.abv[i],
      body: t.body[c.body[i]], acidity: t.acidity[c.acidity[i]], food: c.food[i].map((f) => t.food[f]),
      elaborate: t.elaborate[c.elaborate[i]],
    };
    const o = c.origin?.[i];
    if (o && o !== 3 && o <= 8) out[i].origin = o as WineEntry["origin"]; // 3 is only the shared list, never this file
    if (c.pop?.[i]) out[i].pop = c.pop[i];
    if (c.q?.[i]) out[i].q = c.q[i];
    out[i] = withAppellation(out[i]); // one-grape appellations: Chablis is Chardonnay (lib/appellations.ts)
  }
  return out;
}

