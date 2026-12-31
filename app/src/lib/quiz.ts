// The taste quiz: five everyday questions (coffee, fruit, chocolate, a smell, what you drink) give a
// starting profile, turned into starting stars for classic grapes. Those let "your style %" work before
// you've rated wines; they count less as your own ratings come in, and are never shown as yours.
import { tk } from "./i18n";
import type { Rated } from "./match";

type Trait = "body" | "tannin" | "acid" | "dark" | "redfruit" | "ripe" | "oak" | "earthy" | "herbal" | "aromatic" | "sweet";
type Vec = Partial<Record<Trait, number>>;
export type StyleId = "red" | "white" | "rose" | "sparkling" | "sweet";

export interface Choice { id: string; label: string; v: Vec; style?: StyleId }
export interface Question { id: string; title: string; hint?: string; multi?: boolean; choices: Choice[] }

export const QUESTIONS: Question[] = [
  { id: "coffee", title: tk("How do you take your coffee?"), choices: [
    { id: "espresso", label: tk("Strong and black"), v: { body: 1, tannin: 1 } },
    { id: "black", label: tk("Black, not too strong"), v: { body: 0.4, tannin: 0.4 } },
    { id: "milk", label: tk("With milk"), v: { body: 0, tannin: -0.3, oak: 0.3 } },
    { id: "sweet", label: tk("Sweet, with syrup or sugar"), v: { body: -0.4, tannin: -0.8, sweet: 1 } },
    { id: "none", label: tk("I don't drink coffee"), v: {} },
  ] },
  { id: "fruit", title: tk("Which fruit do you reach for?"), choices: [
    { id: "citrus", label: tk("Lemon, grapefruit, green apple"), v: { acid: 1, herbal: 0.3 } },
    { id: "berries", label: tk("Strawberries, cherries, raspberries"), v: { redfruit: 1, acid: 0.4 } },
    { id: "dark", label: tk("Plums, figs, blackberries"), v: { dark: 1, body: 0.3 } },
    { id: "tropical", label: tk("Mango, peach, pineapple"), v: { ripe: 1, aromatic: 0.5, acid: -0.3 } },
    { id: "none", label: tk("None of these"), v: {} },
  ] },
  { id: "chocolate", title: tk("Your chocolate?"), choices: [
    { id: "dark", label: tk("Dark, 70% or more"), v: { tannin: 0.8, body: 0.5, sweet: -0.5 } },
    { id: "milk", label: tk("Milk chocolate"), v: { body: 0.1, ripe: 0.3 } },
    { id: "white", label: tk("White chocolate or caramel"), v: { sweet: 1, oak: 0.3, tannin: -0.5 } },
    { id: "none", label: tk("Not a chocolate person"), v: {} },
  ] },
  { id: "smell", title: tk("Which smell do you like most?"), choices: [
    { id: "flowers", label: tk("Flowers and perfume"), v: { aromatic: 1 } },
    { id: "grass", label: tk("Cut grass and fresh herbs"), v: { herbal: 1, acid: 0.4 } },
    { id: "vanilla", label: tk("Vanilla, toast, butter"), v: { oak: 1, body: 0.3 } },
    { id: "forest", label: tk("Forest, mushrooms, leather"), v: { earthy: 1, tannin: 0.3 } },
    { id: "none", label: tk("None of these"), v: {} },
  ] },
  { id: "drink", title: tk("What do you usually drink?"), hint: tk("Pick all that apply"), multi: true, choices: [
    { id: "red", label: tk("Red wine"), v: {}, style: "red" },
    { id: "white", label: tk("White wine"), v: {}, style: "white" },
    { id: "rose", label: tk("Rosé"), v: {}, style: "rose" },
    { id: "sparkling", label: tk("Bubbles"), v: {}, style: "sparkling" },
    { id: "sweet", label: tk("Sweet wine"), v: {}, style: "sweet" },
    { id: "new", label: tk("I'm new to wine"), v: {} },
  ] },
];

/** Classic grapes with what they taste like (-1..1). */
const GRAPES: { grape: string; type: string; style: StyleId; t: Vec }[] = [
  { grape: "Cabernet Sauvignon", type: "Red", style: "red", t: { body: 1, tannin: 1, dark: 1, oak: 0.5, herbal: 0.3, sweet: -0.5 } },
  { grape: "Syrah/Shiraz", type: "Red", style: "red", t: { body: 1, tannin: 0.6, dark: 1, earthy: 0.5, ripe: 0.3, sweet: -0.3 } },
  { grape: "Malbec", type: "Red", style: "red", t: { body: 0.8, tannin: 0.4, dark: 1, ripe: 0.6, oak: 0.3 } },
  { grape: "Merlot", type: "Red", style: "red", t: { body: 0.3, tannin: -0.2, dark: 0.6, ripe: 0.4, oak: 0.3 } },
  { grape: "Pinot Noir", type: "Red", style: "red", t: { body: -0.6, tannin: -0.4, redfruit: 1, acid: 0.6, earthy: 0.7 } },
  { grape: "Tempranillo", type: "Red", style: "red", t: { body: 0.4, tannin: 0.4, redfruit: 0.4, oak: 1, earthy: 0.5 } },
  { grape: "Sangiovese", type: "Red", style: "red", t: { body: 0, tannin: 0.5, redfruit: 1, acid: 1, earthy: 0.5, herbal: 0.3 } },
  { grape: "Grenache", type: "Red", style: "red", t: { body: 0.2, tannin: -0.4, redfruit: 1, ripe: 0.7 } },
  { grape: "Sauvignon Blanc", type: "White", style: "white", t: { body: -0.6, acid: 1, herbal: 1, sweet: -0.3 } },
  { grape: "Chardonnay", type: "White", style: "white", t: { body: 0.5, oak: 1, ripe: 0.5, acid: -0.2 } },
  { grape: "Riesling", type: "White", style: "white", t: { body: -0.6, acid: 1, aromatic: 0.8, sweet: 0.6 } },
  { grape: "Pinot Grigio", type: "White", style: "white", t: { body: -0.8, acid: 0.4, tannin: -0.5 } },
  { grape: "Gewürztraminer", type: "White", style: "white", t: { aromatic: 1, ripe: 0.8, sweet: 0.5, acid: -0.5 } },
  { grape: "Grenache", type: "Rosé", style: "rose", t: { body: -0.5, redfruit: 1, acid: 0.4, tannin: -0.6 } },
  { grape: "Chardonnay", type: "Sparkling", style: "sparkling", t: { body: -0.5, acid: 1, oak: 0.3, tannin: -0.6 } },
  { grape: "Moscato", type: "Dessert", style: "sweet", t: { sweet: 1, aromatic: 1, ripe: 0.6, body: -0.5, tannin: -1 } },
];

export type Answers = Record<string, string[]>;
export interface QuizResult { answers: Answers; at: string }

function profile(a: Answers): { v: Vec; styles: Set<StyleId>; newbie: boolean } {
  const v: Vec = {};
  const styles = new Set<StyleId>();
  let newbie = false;
  for (const q of QUESTIONS) for (const id of a[q.id] ?? []) {
    const c = q.choices.find((x) => x.id === id);
    if (!c) continue;
    if (c.style) styles.add(c.style);
    if (c.id === "new") newbie = true;
    for (const [k, x] of Object.entries(c.v) as [Trait, number][]) v[k] = (v[k] ?? 0) + x;
  }
  return { v, styles, newbie };
}

/** Starting stars for each classic grape, best first. */
export function quizStars(a: Answers): { grape: string; type: string; style: StyleId; stars: number }[] {
  const { v, styles } = profile(a);
  return GRAPES.map((g) => {
    let score = 0;
    for (const [k, x] of Object.entries(g.t) as [Trait, number][]) score += (v[k] ?? 0) * x;
    if (styles.size) score += styles.has(g.style) ? 1 : -0.8;
    return { grape: g.grape, type: g.type, style: g.style, stars: Math.max(2, Math.min(4.7, 3.3 + 0.45 * score)) };
  }).sort((x, y) => y.stars - x.stars);
}

/** The quiz as starting ratings for lib/match.ts: they count less the more wines you have rated. */
export function quizSeeds(a: Answers | null, realRated: number): Rated[] {
  if (!a || realRated >= 25) return [];
  const weight = realRated < 3 ? 0.7 : realRated < 10 ? 0.4 : 0.15;
  return quizStars(a).map((g) => ({ type: g.type, grapes: [g.grape], country: "", region: "", rating: g.stars, quiz: true, weight }));
}

/** "You'll probably like…": up to three phrases from the profile. */
export function styleWords(a: Answers): string[] {
  const { v, styles } = profile(a);
  const out: string[] = [];
  const g = (k: Trait) => v[k] ?? 0;
  if (g("body") + g("tannin") >= 1.2 && (!styles.size || styles.has("red"))) out.push(tk("bold, full-bodied reds"));
  else if (g("body") <= -0.2 || g("redfruit") >= 1) out.push(tk("light, fresh wines"));
  if (g("acid") >= 1 || g("herbal") >= 1) out.push(tk("crisp, zesty whites"));
  if (g("oak") >= 1) out.push(tk("a touch of oak: vanilla and toast"));
  if (g("aromatic") >= 1) out.push(tk("aromatic, flowery wines"));
  if (g("earthy") >= 1) out.push(tk("earthy, savoury wines"));
  if (g("sweet") >= 1) out.push(tk("a hint of sweetness"));
  if (g("ripe") >= 1 || g("dark") >= 1) out.push(tk("ripe, fruity wines"));
  return [...new Set(out)].slice(0, 3);
}

const KEY = "cepage-quiz";
export const readQuiz = (): QuizResult | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
export const saveQuiz = (answers: Answers) => { try { localStorage.setItem(KEY, JSON.stringify({ answers, at: new Date().toISOString() })); } catch { /* storage not allowed */ } };
