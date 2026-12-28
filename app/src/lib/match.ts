// "Will I like it?": how well a wine fits your taste, from the wines you rated. Each rated wine counts
// as much as it is like this one (same colour, shared grapes, same region or country), and the guess is
// pulled toward your usual rating when little is alike. Shown as a percentage with the reason. Needs a
// few rated wines; it is a guess from your own stars, never a rating of the wine.
import { kindOf } from "./serving";

/** quiz: a starting guess from the taste quiz (lib/quiz.ts), counted at `weight` and never quoted as yours. */
export interface Rated { type: string; grapes: string[]; country: string; region: string; rating: number; key?: string; quiz?: boolean; weight?: number }
export interface Wine { type: string; grapes?: string[]; country?: string; region?: string; key?: string }

export interface Fit {
  /** 5-98: how well it fits. */
  pct: number;
  /** The predicted stars, 1-5. */
  stars: number;
  /** What it's based on, most telling first: e.g. { what: "Cabernet Sauvignon", avg: 4.3, n: 3 }. */
  because: { kind: "grape" | "region" | "country" | "colour" | "quiz"; what: string; avg: number; n: number }[];
}

const MIN_RATED = 3;
const PRIOR = 1; // one "usual wine" the guess starts from
const RANK = { grape: 0, region: 1, country: 2, colour: 3, quiz: 4 } as const;
const low = (s?: string) => (s ?? "").trim().toLowerCase();

export function fitOf(wine: Wine, rated: Rated[]): Fit | null {
  const mine = rated.filter((r) => r.rating > 0 && (!wine.key || r.key !== wine.key));
  if (mine.length < MIN_RATED || !wine.type) return null;
  const wt = (r: Rated) => r.weight ?? 1;
  const mean = mine.reduce((s, r) => s + r.rating * wt(r), 0) / mine.reduce((s, r) => s + wt(r), 0);
  const kind = kindOf(wine.type);
  const grapes = new Set((wine.grapes ?? []).map(low).filter(Boolean));
  let sum = PRIOR * mean, weight = PRIOR, alike = 0;
  for (const r of mine) {
    const sameKind = kindOf(r.type) === kind;
    const shared = r.grapes.filter((g) => grapes.has(low(g))).length;
    const sameRegion = !!wine.region && low(r.region) === low(wine.region);
    const sameCountry = !!wine.country && low(r.country) === low(wine.country);
    let w = (sameKind ? 1 : 0.15) + Math.min(shared, 2) * 2 + (sameRegion ? 1.5 : sameCountry ? 0.8 : 0);
    if (!sameKind && !shared) w *= 0.5;
    w *= wt(r);
    sum += w * r.rating; weight += w;
    if (sameKind || shared) alike += w;
  }
  if (alike < 1.5) return null; // nothing like it rated yet: no guess
  const stars = sum / weight;
  const pct = Math.max(5, Math.min(98, Math.round(((stars - 2) / 3) * 100)));

  // The reasons: the groups this wine belongs to that you rated, best supported first.
  const group = (kindName: Fit["because"][number]["kind"], what: string, test: (r: Rated) => boolean) => {
    const g = mine.filter((r) => !r.quiz && test(r));
    return g.length ? { kind: kindName, what, avg: g.reduce((s, r) => s + r.rating, 0) / g.length, n: g.length } : null;
  };
  const because = [
    ...[...grapes].map((g) => group("grape", (wine.grapes ?? []).find((x) => low(x) === g) ?? g, (r) => r.grapes.some((x) => low(x) === g))),
    wine.region ? group("region", wine.region, (r) => low(r.region) === low(wine.region)) : null,
    wine.country ? group("country", wine.country, (r) => low(r.country) === low(wine.country)) : null,
    group("colour", wine.type, (r) => kindOf(r.type) === kind),
  ].filter((x): x is NonNullable<typeof x> => !!x)
    // the most specific first: a grape says more than a country, a country more than the colour
    .sort((a, b) => RANK[a.kind] - RANK[b.kind] || b.n - a.n);
  // a second reason only if it says something new (not the same wines again)
  const shown = because.filter((b, i) => i === 0 || !(b.n === because[0].n && Math.abs(b.avg - because[0].avg) < 0.05));
  // only the quiz to go by: say so
  if (!shown.length && mine.some((r) => r.quiz)) shown.push({ kind: "quiz", what: "", avg: stars, n: 0 });
  return { pct, stars, because: shown.slice(0, 2) };
}
