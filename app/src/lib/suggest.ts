// The quick tasting's closed questions, and "You may also like": wines picked from the list by how
// the taster answered. Hand-written rules on the list's body, acidity and food matches and the grapes'
// usual tannin (serving.ts): a sommelier's rule of thumb, not knowledge of each bottle.
import type { WineEntry } from "./matcher";
import { colourOf, norm } from "./normalize";
import { grapeTannin } from "./serving";
import type { Style } from "./tasting";

import { ltr, tk, tr } from "./i18n";
export type Feel = "light" | "smooth" | "rich" | "harsh";
export type Meal = "meat" | "poultry" | "fish" | "veg" | "salad" | "cheese" | "spicy" | "dessert" | "none";
export type Match = "perfect" | "good" | "fine" | "clash";
export type Temp = "cold" | "right" | "warm" | "hot";
export type Through = "fresh" | "ripe" | "earthy" | "oak";

/** "How much did you enjoy it?" sets the stars. */
export const ENJOY = [
  { label: tk("Loved it"), rating: 5 },
  { label: tk("Liked it"), rating: 4 },
  { label: tk("It was OK"), rating: 3 },
  { label: tk("Not for me"), rating: 1.5 },
] as const;
export function enjoyOf(rating: number): number | null {
  if (!rating) return null;
  return rating >= 4.5 ? 0 : rating >= 3.5 ? 1 : rating >= 2.5 ? 2 : 3;
}

const RED_FEEL: Record<Feel, string> = { light: tk("Light and fresh"), smooth: tk("Smooth and soft"), rich: tk("Rich and bold"), harsh: tk("Harsh or sour") };
const WHITE_FEEL: Record<Feel, string> = { light: tk("Light and crisp"), smooth: tk("Smooth and creamy"), rich: tk("Rich and full"), harsh: tk("Too sour or too sweet") };
export function feelLabels(style: Style): Record<Feel, string> {
  return style === "red" || style === "orange" || style === "fortified" ? RED_FEEL : WHITE_FEEL;
}
export const FEELS: Feel[] = ["light", "smooth", "rich", "harsh"];

export const MEALS: { v: Meal; label: string }[] = [
  { v: "meat", label: tk("Red meat or barbecue") }, { v: "poultry", label: tk("Chicken, duck or pork") },
  { v: "fish", label: tk("Fish or seafood") }, { v: "veg", label: tk("Pasta or pizza") },
  { v: "salad", label: tk("Salad or vegetables") }, { v: "cheese", label: tk("Cheese") },
  { v: "spicy", label: tk("Spicy or Asian food") }, { v: "dessert", label: tk("Dessert or chocolate") },
  { v: "none", label: tk("No food, or just snacks") },
];
export const MATCHES: { v: Match; label: string }[] = [
  { v: "perfect", label: tk("Perfect match") }, { v: "good", label: tk("Good") }, { v: "fine", label: tk("Fine") }, { v: "clash", label: tk("They clashed") },
];
export const TEMPS: { v: Temp; label: string }[] = [
  { v: "cold", label: tk("Too cold") }, { v: "right", label: tk("Just right") }, { v: "warm", label: tk("A bit warm") }, { v: "hot", label: tk("Too warm") },
];
export const THROUGH: { v: Through; label: string }[] = [
  { v: "fresh", label: tk("Fresh fruit") }, { v: "ripe", label: tk("Ripe, jammy fruit") },
  { v: "earthy", label: tk("Earthy and spicy") }, { v: "oak", label: tk("Oak, vanilla, toast") },
];

/** The list's food words for each meal answer. */
const MEAL_FOOD: Record<Exclude<Meal, "none">, Set<string>> = {
  meat: new Set(["Beef", "Lamb", "Game Meat", "Veal", "Barbecue", "Grilled", "Meat", "Cured Meat"]),
  poultry: new Set(["Poultry", "Chicken", "Duck", "Pork", "Ham", "Curry Chicken"]),
  fish: new Set(["Fish", "Rich Fish", "Lean Fish", "Shellfish", "Codfish", "Seafood", "Sushi", "Sashimi"]),
  // "veg" kept its name from when it was "Pasta, pizza or vegetables": older tastings still mean that
  veg: new Set(["Pasta", "Pizza", "Lasagna", "Risotto", "Tomato Dishes", "Eggplant Parmigiana", "Vegetarian", "Mushrooms"]),
  salad: new Set(["Salad", "Vegetarian", "Mushrooms", "Beans", "Baked Potato", "Appetizer"]),
  cheese: new Set(["Cheese", "Hard Cheese", "Soft Cheese", "Mild Cheese", "Blue Cheese", "Goat Cheese", "Maturated Cheese", "Medium-cured Cheese"]),
  spicy: new Set(["Spicy Food", "Asian Food", "Curry Chicken", "Yakissoba", "Sushi"]),
  dessert: new Set(["Dessert", "Sweet Dessert", "Fruit Dessert", "Citric Dessert", "Cake", "Chocolate", "Spiced Fruit Cake", "Dried Fruits"]),
};
const GOOD_WITH: Record<Exclude<Meal, "none">, string> = {
  meat: tk("good with meat"), poultry: tk("good with chicken and pork"), fish: tk("good with fish"), veg: tk("good with pasta and pizza"),
  salad: tk("good with vegetables"), cheese: tk("good with cheese"), spicy: tk("good with spicy food"), dessert: tk("good with dessert"),
};

const BODY: Record<string, number> = { "Very light-bodied": 0, "Light-bodied": 1, "Medium-bodied": 2, "Full-bodied": 3, "Very full-bodied": 4 };
const ACID: Record<string, number> = { Low: 0, Medium: 1, High: 2 };
const NEW_WORLD = new Set(["United States", "Australia", "Argentina", "Chile", "South Africa", "New Zealand", "Brazil", "Uruguay", "Mexico"]);
/** The big wine countries: their wines are the easiest to find in a shop. */
const MAIN = new Set(["France", "Italy", "Spain", "Portugal", "Germany", "Austria", "United States", "Australia", "Argentina", "Chile", "New Zealand", "South Africa"]);
const OLD_WORLD = new Set(["France", "Italy", "Spain", "Portugal", "Germany", "Austria", "Greece", "Hungary"]);

export interface TasteAnswers {
  rating: number;
  feel?: Feel;
  meal?: Meal;
  match?: Match;
  through?: Through;
}

export interface Suggestion { entry: WineEntry; reason: string }

/** True when the answers say more than the stars alone. */
export const hasAnswers = (a: Partial<TasteAnswers>) => !!(a.feel || a.meal || a.through);

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** Three wines from the list for someone who answered `a` about `tasted`. Deterministic. */
export function suggestFrom(tasted: WineEntry, a: TasteAnswers, entries: WineEntry[], exclude: Set<string>, n = 3): Suggestion[] {
  const colour = colourOf(tasted.type);
  const liked = a.rating >= 3.5;
  const b0 = BODY[tasted.body ?? ""] ?? (colour === "red" ? 2.5 : 1.5);
  const a0 = ACID[tasted.acidity ?? ""] ?? 1;
  const t0 = grapeTannin(tasted.grapes) ?? (colour === "red" ? 2 : 0);
  let tb = b0, ta = a0, tt = t0;
  let say = "";
  switch (a.feel) {
    case "light":
      if (liked) { tb = Math.min(b0, 1.5); ta = 2; say = colour === "red" ? tk("Also light and fresh") : tk("Also light and crisp"); }
      else { tb = b0 + 1; say = tk("Fuller than this one"); }
      break;
    case "smooth":
      if (liked) { tb = 2; ta = 1; tt = Math.min(t0, 1); say = colour === "red" ? tk("Also smooth and soft") : tk("Also smooth and creamy"); }
      else { tb = b0 + 1; ta = 2; say = tk("More character"); }
      break;
    case "rich":
      if (liked) { tb = Math.max(b0, 3.5); say = colour === "red" ? tk("Also rich and bold") : tk("Also rich and full"); }
      else { tb = 2; tt = Math.min(t0, 1); say = tk("Lighter and softer"); }
      break;
    case "harsh":
      tt = Math.max(0, t0 - 1.5); ta = Math.min(a0, 1);
      say = colour === "red" ? tk("Softer, rounder") : tk("Rounder, less sharp");
      break;
  }
  const meal = a.meal && a.meal !== "none" && (a.match === "perfect" || a.match === "good") ? a.meal : null;
  const sameGrapeOk = liked && a.feel !== "harsh";
  const g0 = tasted.grapes[0] ? norm(tasted.grapes[0]) : "";

  const scored: { e: WineEntry; s: number; t: number | null }[] = [];
  for (const e of entries) {
    if (exclude.has(e.key) || e.key === tasted.key || colourOf(e.type) !== colour || !e.grapes.length) continue;
    const g = norm(e.grapes[0]);
    if (!sameGrapeOk && g === g0) continue;
    const t = grapeTannin(e.grapes);
    const body = BODY[e.body ?? ""], acid = ACID[e.acidity ?? ""];
    if (body === undefined || acid === undefined) continue;
    let s = -Math.abs(body - tb) - 0.7 * Math.abs(acid - ta) - (t === null ? (colour === "red" ? 0.6 : 0.2) : 0.8 * Math.abs(t - tt));
    if (meal && e.food?.some((f) => MEAL_FOOD[meal].has(f))) s += 0.6;
    if (a.through === "ripe" && NEW_WORLD.has(e.country)) s += 0.4;
    if (a.through === "earthy" && OLD_WORLD.has(e.country)) s += 0.4;
    if (a.through === "fresh" && acid === 2) s += 0.3;
    if (a.through === "oak" && body >= 3) s += 0.3;
    if (MAIN.has(e.country)) s += 0.35;
    if (e.vintages.length >= 8) s += 0.3; // a wine made for years: more likely to be found in shops
    s += hash(tasted.key + e.key) * 0.25; // spread the ties, the same way every time
    scored.push({ e, s, t });
  }
  scored.sort((x, y) => y.s - x.s);

  const out: Suggestion[] = [];
  const grapes = new Set<string>(), countries = new Set<string>();
  const reasonFor = (e: WineEntry, t: number | null, same: boolean) => {
    const parts: string[] = [];
    if (same) parts.push(tk("Same grape, another region"));
    else if (a.feel === "harsh" && t !== null && t < t0) parts.push(tk("Softer tannins"));
    else if (say) parts.push(say);
    if (meal && e.food?.some((f) => MEAL_FOOD[meal].has(f))) parts.push(GOOD_WITH[meal]);
    return parts.join(" · "); // English keys: reasonText() translates them where they're shown
  };
  if (sameGrapeOk && g0) {
    const same = scored.find((x) => norm(x.e.grapes[0]) === g0 && x.e.region !== tasted.region);
    if (same) { out.push({ entry: same.e, reason: reasonFor(same.e, same.t, true) }); grapes.add(g0); countries.add(same.e.country); }
  }
  grapes.add(g0);
  for (const x of scored) {
    if (out.length >= n) break;
    const g = norm(x.e.grapes[0]);
    if (grapes.has(g) || countries.has(x.e.country)) continue;
    grapes.add(g); countries.add(x.e.country);
    out.push({ entry: x.e, reason: reasonFor(x.e, x.t, false) });
  }
  return out;
}

/** After "How was the temperature?": what to do next time, from the serving guide's temperature. */
export function tempTip(temp: Temp | undefined, best: { c: string; tip: string }): string | null {
  if (!temp || temp === "right") return null;
  if (temp === "cold") return tr("This one shows best at {temp}. Next time take it out of the fridge a little earlier, or warm the glass in your hands: too cold hides the fruit.", { temp: ltr(best.c) });
  return `${tr("This one shows best at {temp}.", { temp: ltr(best.c) })} ${best.tip} ${tr("Too warm makes a wine taste of alcohol, so don't blame the wine.")}`;
}

/** A suggestion's reason in the app's language, then its grape and country. */
export function reasonText(reason: string, e: Pick<WineEntry, "grapes" | "country">, country: (c: string) => string = (c) => c): string {
  const r = reason ? reason.split(" · ").map((x) => tr(x)).join(" · ") : "";
  const where = [e.grapes[0], country(e.country)].filter(Boolean).join(", ");
  return [r && r.charAt(0).toUpperCase() + r.slice(1), where].filter(Boolean).join(" · ");
}
