// "What should I bring?": invited to dinner, which supermarket bottle to bring. The dish (or "for the
// hosts"), a budget and kosher pick from the wines the supermarkets sell (lib/shelf.ts), ranked by how
// well each goes with the food (lib/pairing.ts), how well it fits your taste when you rated enough
// wines (lib/match.ts), how much drinkers like it, and a price that looks like a gift. One per winery,
// three at most, with a line to say when you hand it over.
import { fitOf, type Rated } from "./match";
import { pairScore, type DishKind } from "./pairing";
import { kindOf } from "./serving";
import { tk } from "./i18n";
import type { WineEntry } from "./matcher";

export interface BringAsk { dish: DishKind | null; budget: number; kosher: boolean }
export interface Bring { w: WineEntry; price: number; chain: string; score: number; pair?: "great" | "good" | "ok"; fit?: number; line: string }

/** What to say with a bottle for the hosts, by its style. */
const HOST_LINE: Record<string, string> = {
  red: tk("A red that goes with most of the table."),
  white: tk("A fresh white to open with the first course."),
  rose: tk("A rosé that suits almost any dish."),
  sparkling: tk("Bubbles to start the evening."),
  sweet: tk("Something sweet for dessert."),
  fortified: tk("Something sweet for dessert."),
};

export function toBring(wines: { w: WineEntry; price: number; chain: string; kosher: boolean }[], ask: BringAsk, rated: Rated[] = []): Bring[] {
  const out: Bring[] = [];
  for (const c of wines) {
    if (c.price > ask.budget || (ask.kosher && !c.kosher) || !c.w.type) continue;
    const style = kindOf(c.w.type);
    let pairPart = 0, pair: Bring["pair"];
    if (ask.dish) {
      const p = pairScore(c.w, [ask.dish]);
      if (p.clash || p.level === "poor") continue;
      pair = p.level; pairPart = p.score; // 1.2-3
    } else {
      if (style === "sweet" || style === "fortified") continue; // for the hosts: a wine for the meal
      pairPart = style === "red" ? 2.2 : style === "sparkling" ? 2.1 : 2;
    }
    const fit = fitOf(c.w, rated);
    const liked = c.w.q ? Math.max(0, Math.min(1, (c.w.q - 360) / 80)) : 0.3; // 3.6-4.4 stars
    const known = Math.min(1, (c.w.pop ?? 0) / 10);
    const gift = c.price >= ask.budget * 0.45 ? 1 : c.price / (ask.budget * 0.45); // not the cheapest bottle on the shelf
    const score = pairPart * 1.2 + (fit ? (fit.pct / 100) * 1.5 : 0) + liked * 0.6 + known * 0.3 + gift * 0.5;
    // the dish's reason once, on the first pick; the others say what each bottle brings (picked below)
    const line = HOST_LINE[style] ?? HOST_LINE.red;
    out.push({ w: c.w, price: c.price, chain: c.chain, score, pair, fit: fit?.pct, line });
  }
  out.sort((a, b) => b.score - a.score);
  const picked: Bring[] = [], wineries = new Set<string>();
  for (const b of out) {
    const who = b.w.winery.trim().toLowerCase();
    if (who && wineries.has(who)) continue;
    wineries.add(who);
    picked.push(b);
    if (picked.length === 3) break;
  }
  if (ask.dish && picked[0]) picked[0] = { ...picked[0], line: ask.dish.why };
  return picked;
}
