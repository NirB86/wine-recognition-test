// "What shall we open tonight?": one bottle from your cellar, without a dish (the Dinner screen does
// dishes). It weighs, in this order: a bottle past its best years or in its last one, your own stars
// for the wine, how well it fits your taste (lib/match.ts), and a wine you have several bottles of.
// A bottle still too young drops down the list.
import { usualWindow, type WindowInput } from "./drinkWindow";
import { fitOf, type Rated } from "./match";
import { tk } from "./i18n";

export interface TonightItem {
  w: WindowInput & { key: string; country?: string; region?: string; grapes?: string[] };
  bottles: number; rating: number | null; stockYear: number | null; drinkBy: number | null;
}
export interface Pick<T> { item: T; score: number; why: string; n?: number | string }

export function tonightPicks<T extends TonightItem>(items: T[], rated: Rated[], thisYear = new Date().getFullYear()): Pick<T>[] {
  const out: Pick<T>[] = [];
  for (const item of items) {
    if (item.bottles <= 0) continue;
    const win = item.stockYear ? usualWindow(item.w, item.stockYear) : null;
    const to = item.drinkBy ?? win?.to ?? null;
    const from = win?.from ?? null;
    let score = 0;
    let why: string = tk("Ready to drink");
    let n: number | string | undefined;
    if (to && thisYear > to) { score += 3; why = tk("Past its best years: better open it soon"); }
    else if (to && to - thisYear <= 1) { score += 2.5; why = tk("In its last good years"); }
    else if (from && thisYear < from) { score -= 2; why = tk("Still young: it will be better from {n}"); n = from; }
    else if (from) score += 1;
    if (item.rating !== null) {
      score += (item.rating - 3) * 0.8;
      if (item.rating >= 4 && score < 3) { why = tk("You gave it ★ {n}"); n = item.rating; }
    } else {
      const fit = fitOf({ ...item.w, key: item.w.key }, rated);
      if (fit) {
        score += (fit.pct - 50) / 25;
        if (fit.pct >= 70 && score < 3 && !(from && thisYear < from)) { why = tk("{n}% your style"); n = fit.pct; }
      }
    }
    if (item.bottles > 1) score += 0.3;
    out.push({ item, score, why, n });
  }
  return out.sort((a, b) => b.score - a.score);
}
