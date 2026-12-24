// Home's cover with bottles in stock: which one to open next, and why. First a bottle due soon (or
// past) its drinking window, earliest first; else your best rated in stock; else the newest.
export interface NextIn { key: string; bottles: number; drinkBy: number | null; rating: number | null; last: string }
export type Why = { kind: "soon"; year: number } | { kind: "past"; year: number } | { kind: "best"; rating: number } | { kind: "waiting"; bottles: number };

export function nextToOpen<T extends NextIn>(items: T[], thisYear = new Date().getFullYear()): { item: T; why: Why } | null {
  const stock = items.filter((i) => i.bottles > 0);
  if (!stock.length) return null;
  const due = stock.filter((i) => i.drinkBy !== null && i.drinkBy <= thisYear + 1)
    .sort((a, b) => a.drinkBy! - b.drinkBy! || (b.rating ?? 0) - (a.rating ?? 0));
  if (due.length) return { item: due[0], why: { kind: due[0].drinkBy! < thisYear ? "past" : "soon", year: due[0].drinkBy! } };
  const rated = stock.filter((i) => i.rating !== null).sort((a, b) => b.rating! - a.rating! || b.last.localeCompare(a.last));
  if (rated.length) return { item: rated[0], why: { kind: "best", rating: rated[0].rating! } };
  const newest = [...stock].sort((a, b) => b.last.localeCompare(a.last))[0];
  return { item: newest, why: { kind: "waiting", bottles: newest.bottles } };
}
