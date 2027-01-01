// Supermarket prices and kosher marks (public/data/shelf.json, scripts/build_shelf.py, refreshed weekly).
// Prices are the chains' online-store prices from the law's price-transparency files; a wine shows
// them only when a chain sells it by a barcode the list knows. Kosher only where a source says so.
// Loaded once, on first use; without a connection the app just shows no prices.
import { useSyncExternalStore } from "react";
import { SAME_WINE } from "./sameWine";

export interface Shelf { updated: string; chains: string[]; prices: Record<string, [number, number, number, string][]>; kosher: number[] }
export interface Price { chain: string; price: number; ml: number; day: string }

let shelf: Shelf | null = null;
let kosherSet = new Set<number>();
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();

export function loadShelf(): Promise<void> {
  loading ??= fetch(`${import.meta.env.BASE_URL}data/shelf.json`, { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .then((s: Shelf | null) => {
      if (!s) return;
      shelf = merged(s);
      kosherSet = new Set(shelf.kosher);
      subs.forEach((f) => f());
    })
    .catch(() => { loading = null; }); // try again next time
  return loading;
}

/** A wine listed twice (lib/sameWine.ts): the kept one carries the other's prices and kosher mark. */
function merged(s: Shelf): Shelf {
  const prices = { ...s.prices };
  const kosher = new Set(s.kosher);
  for (const [from, to] of Object.entries(SAME_WINE)) {
    const a = from.slice(2), b = to.slice(2);
    if (prices[a]) { const seen = new Set<number>(); // one price per chain, the lower
      prices[b] = [...(prices[b] ?? []), ...prices[a]].sort((x, y) => x[1] - y[1]).filter(([c]) => !seen.has(c) && !!seen.add(c));
      delete prices[a]; }
    if (kosher.has(Number(a))) kosher.add(Number(b));
  }
  return { ...s, prices, kosher: [...kosher] };
}

/** For tests: use this shelf. */
export function setShelf(s: Shelf | null) { shelf = s && merged(s); kosherSet = new Set(shelf?.kosher ?? []); subs.forEach((f) => f()); }

const idOf = (key: string) => (key.startsWith("x:") ? Number(key.slice(2)) : NaN);

/** The supermarket prices of a wine (by its key, "x:123"), cheapest first. */
export function pricesOf(key: string): Price[] {
  const p = shelf?.prices[String(idOf(key))];
  return p ? p.map(([c, price, ml, day]) => ({ chain: shelf!.chains[c], price, ml, day })) : [];
}

export const isKosher = (key: string) => kosherSet.has(idOf(key));

/** Keys of every wine with a supermarket price. */
export const pricedKeys = () => Object.keys(shelf?.prices ?? {}).map((id) => `x:${id}`);

export const shelfDate = () => shelf?.updated ?? "";

/** Re-renders when the shelf arrives; loads it on first use. */
export function useShelf(): boolean {
  void loadShelf();
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => shelf !== null);
}

/** "₪74.30", or "₪74" for a whole number. */
export const shekels = (n: number) => `₪${Number.isInteger(n) ? n : n.toFixed(2)}`;
