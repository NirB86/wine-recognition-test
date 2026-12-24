// "Favourite" on Home's numbers band: the grape you rate best, over at least two rated wines; else the
// country; else, with a single rated wine, its grape if you liked it. Null: nothing to say yet.
export interface FavIn { grapes: string[]; country: string; rating: number | null }
export interface Favourite { kind: "grape" | "country"; value: string }

function best(groups: Map<string, number[]>, min: number): string | null {
  let top: { k: string; avg: number; n: number } | null = null;
  for (const [k, rs] of groups) {
    if (rs.length < min) continue;
    const avg = rs.reduce((a, b) => a + b, 0) / rs.length;
    if (!top || avg > top.avg + 1e-9 || (Math.abs(avg - top.avg) < 1e-9 && rs.length > top.n)) top = { k, avg, n: rs.length };
  }
  return top?.k ?? null;
}

export function favourite(items: FavIn[]): Favourite | null {
  const rated = items.filter((i) => i.rating !== null && i.rating > 0);
  const grapes = new Map<string, number[]>(), countries = new Map<string, number[]>();
  for (const i of rated) {
    for (const g of new Set(i.grapes.slice(0, 2))) grapes.set(g, [...(grapes.get(g) ?? []), i.rating!]);
    if (i.country) countries.set(i.country, [...(countries.get(i.country) ?? []), i.rating!]);
  }
  const g = best(grapes, 2);
  if (g) return { kind: "grape", value: g };
  const c = best(countries, 2);
  if (c) return { kind: "country", value: c };
  const top = [...rated].sort((a, b) => b.rating! - a.rating!)[0];
  if (top && top.rating! >= 3.5) {
    if (top.grapes[0]) return { kind: "grape", value: top.grapes[0] };
    if (top.country) return { kind: "country", value: top.country };
  }
  return null;
}
