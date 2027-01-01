// Details for a wine the list knows little about (a private wine, a shared one, or a Wine Enthusiast /
// Open Food Facts row): body, acidity, food and alcohol (grapes are computed but never shown as the wine's), taken from its closest relatives in
// the list. Closest first: the same producer and colour, then the same region and colour, then the
// same country, colour and a grape. Shown as an estimate, with what it was based on.
import { colourOf, norm } from "./normalize";
import { inRegion, type WineEntry } from "./matcher";

export interface Estimate {
  body?: string;
  acidity?: string;
  food: string[];
  abv?: number;
  grapes: string[];
  /** What it's based on: n wines by this producer, from this region, or from this country. */
  basis: { by: "producer" | "region" | "country"; n: number; place: string };
}
type Want = Pick<WineEntry, "winery" | "region" | "country" | "type" | "grapes">;

const mode = <T,>(xs: T[]) => {
  const m = new Map<T, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : undefined; };

export function estimate(w: Want, list: WineEntry[], min = { producer: 3, region: 3, country: 8 }): Estimate | null {
  const colour = colourOf(w.type);
  const rich = list.filter((e) => e.body || e.food?.length); // only wines with details to give
  const sameColour = (e: WineEntry) => !colour || colourOf(e.type) === colour;
  const winery = norm(w.winery);
  const grapes = new Set((w.grapes ?? []).map(norm));
  const tiers: [Estimate["basis"]["by"], string, (e: WineEntry) => boolean, number][] = [
    ["producer", w.winery, (e) => !!winery && norm(e.winery) === winery && sameColour(e) && (!w.region || !e.region || inRegion(e.region, w.region) || inRegion(w.region, e.region)), min.producer],
    ["region", w.region, (e) => !!w.region && e.country === w.country && inRegion(e.region, w.region) && sameColour(e), min.region],
    ["country", w.country, (e) => !!w.country && e.country === w.country && sameColour(e) && (!grapes.size || e.grapes.some((g) => grapes.has(norm(g)))), min.country],
  ];
  // one or two wines by the producer say little about this one (Carmel's one other white is full-bodied;
  // Vino is light): three at least, else the region's or country's wines
  for (const [by, place, fits, need] of tiers) {
    const rel = rich.filter(fits);
    if (rel.length < need) continue;
    const food = mode(rel.flatMap((e) => e.food ?? [])).filter(([, n]) => n >= Math.max(1, rel.length * 0.25)).slice(0, 5).map(([f]) => f);
    return {
      body: mode(rel.map((e) => e.body).filter(Boolean) as string[])[0]?.[0],
      acidity: mode(rel.map((e) => e.acidity).filter(Boolean) as string[])[0]?.[0],
      food,
      abv: median(rel.map((e) => e.abv).filter((a): a is number => !!a)),
      grapes: mode(rel.flatMap((e) => e.grapes)).filter(([, n]) => n >= rel.length * 0.4).slice(0, 3).map(([g]) => g),
      basis: { by, n: rel.length, place },
    };
  }
  return null;
}
