// What the tasting form asks, fitted to the wine: its colour decides the palate questions and the
// colour words (after the WSET systematic approach), its grapes put their typical aromas first.
import type { Palate } from "./types";

export type Style = "red" | "white" | "rose" | "orange" | "sparkling" | "sweet" | "fortified";

export function styleOf(type: string, grapes: string[] = []): Style {
  const t = type.toLowerCase();
  if (t.startsWith("sparkling")) return "sparkling";
  if (t.startsWith("fortified") || t.includes("port")) return "fortified";
  if (t.startsWith("dessert")) return "sweet";
  if (t.startsWith("ros")) return "rose";
  if (t.startsWith("orange")) return "orange";
  if (t.startsWith("white")) return "white";
  if (t.startsWith("red")) return "red";
  return grapes.some((g) => WHITE_GRAPES.has(g.toLowerCase())) ? "white" : "red";
}

/** Palate questions. Tannin only where there is skin contact; bubbles only for sparkling wine. */
export const PALATE_FOR: Record<Style, (keyof Palate)[]> = {
  red: ["acidity", "tannin", "body", "alcohol"],
  white: ["sweetness", "acidity", "body", "alcohol"],
  rose: ["sweetness", "acidity", "body", "alcohol"],
  orange: ["acidity", "tannin", "body", "alcohol"],
  sparkling: ["sweetness", "acidity", "mousse", "body"],
  sweet: ["sweetness", "acidity", "body", "alcohol"],
  fortified: ["sweetness", "tannin", "body", "alcohol"],
};

export const PALATE_NAMES: Record<keyof Palate, string> = {
  sweetness: "Sweetness", acidity: "Acidity", tannin: "Tannin", body: "Body", alcohol: "Alcohol", mousse: "Bubbles",
};

/** Colour words for the glass (WSET). */
export const COLOURS_FOR: Record<Style, string[]> = {
  red: ["Purple", "Ruby", "Garnet", "Tawny"],
  white: ["Lemon-green", "Lemon", "Gold", "Amber"],
  rose: ["Pink", "Salmon", "Orange"],
  orange: ["Gold", "Amber", "Orange"],
  sparkling: ["Lemon-green", "Lemon", "Gold", "Pink", "Salmon"],
  sweet: ["Lemon", "Gold", "Amber", "Brown"],
  fortified: ["Ruby", "Garnet", "Tawny", "Amber", "Brown"],
};

const AROMAS: Record<Style, string[]> = {
  red: ["Red cherry", "Raspberry", "Strawberry", "Blackberry", "Plum", "Blackcurrant", "Violet", "Black pepper", "Clove", "Vanilla", "Oak", "Tobacco", "Leather", "Forest floor", "Mushroom", "Earth"],
  white: ["Lemon", "Lime", "Green apple", "Pear", "Peach", "Apricot", "Pineapple", "Grapefruit", "Honey", "Blossom", "Grass", "Butter", "Vanilla", "Toast", "Almond", "Mineral"],
  rose: ["Strawberry", "Raspberry", "Red cherry", "Redcurrant", "Watermelon", "Peach", "Grapefruit", "Rose", "Blossom", "Herbs", "Mineral"],
  orange: ["Apricot", "Orange peel", "Dried peach", "Tea", "Honey", "Ginger", "Nuts", "Herbs", "Bruised apple"],
  sparkling: ["Green apple", "Lemon", "Pear", "Red berries", "Brioche", "Toast", "Biscuit", "Almond", "Honey", "Mineral"],
  sweet: ["Honey", "Apricot", "Peach", "Orange peel", "Raisin", "Fig", "Caramel", "Saffron", "Ginger", "Vanilla"],
  fortified: ["Raisin", "Fig", "Prune", "Blackberry", "Caramel", "Toffee", "Walnut", "Coffee", "Chocolate", "Orange peel"],
};

/** Typical aromas of common grapes, shown first. */
const GRAPE_AROMAS: Record<string, string[]> = {
  "sauvignon blanc": ["Gooseberry", "Grapefruit", "Lime", "Passion fruit", "Grass", "Green pepper", "Elderflower", "Flint"],
  chardonnay: ["Green apple", "Lemon", "Peach", "Pineapple", "Butter", "Vanilla", "Toast", "Hazelnut"],
  riesling: ["Lime", "Green apple", "Peach", "Apricot", "Blossom", "Honey", "Petrol", "Slate"],
  "chenin blanc": ["Green apple", "Quince", "Pear", "Honey", "Chamomile", "Wet wool"],
  "pinot grigio": ["Pear", "Lemon", "Green apple", "Almond", "Blossom"],
  "pinot gris": ["Pear", "Peach", "Honey", "Ginger", "Smoke"],
  "gewurztraminer": ["Lychee", "Rose", "Ginger", "Peach", "Orange blossom"],
  viognier: ["Apricot", "Peach", "Honeysuckle", "Ginger"],
  albarino: ["Peach", "Lemon", "Grapefruit", "Saline", "Blossom"],
  "gruner veltliner": ["Green apple", "Lime", "White pepper", "Lentil", "Celery"],
  muscat: ["Grape", "Orange blossom", "Peach", "Rose"],
  moscato: ["Grape", "Orange blossom", "Peach", "Rose"],
  semillon: ["Lemon", "Honey", "Lanolin", "Toast"],
  "pinot noir": ["Red cherry", "Raspberry", "Strawberry", "Mushroom", "Forest floor", "Clove"],
  "cabernet sauvignon": ["Blackcurrant", "Blackberry", "Green pepper", "Mint", "Cedar", "Vanilla", "Tobacco"],
  merlot: ["Plum", "Black cherry", "Blackberry", "Chocolate", "Vanilla", "Clove"],
  "cabernet franc": ["Raspberry", "Red cherry", "Green pepper", "Violet", "Graphite"],
  carmenere: ["Green pepper", "Plum", "Blackberry", "Paprika", "Spice"],
  syrah: ["Blackberry", "Black pepper", "Violet", "Smoke", "Olive", "Leather"],
  shiraz: ["Blackberry", "Black pepper", "Plum", "Chocolate", "Eucalyptus", "Vanilla"],
  grenache: ["Strawberry", "Raspberry", "White pepper", "Garrigue", "Liquorice"],
  garnacha: ["Strawberry", "Raspberry", "White pepper", "Garrigue", "Liquorice"],
  tempranillo: ["Red cherry", "Plum", "Leather", "Tobacco", "Vanilla", "Coconut"],
  sangiovese: ["Sour cherry", "Plum", "Tomato leaf", "Dried herbs", "Leather"],
  nebbiolo: ["Rose", "Tar", "Red cherry", "Dried herbs", "Leather"],
  malbec: ["Plum", "Blackberry", "Violet", "Cocoa"],
  zinfandel: ["Blackberry jam", "Raisin", "Black pepper", "Liquorice"],
  primitivo: ["Blackberry jam", "Raisin", "Black pepper", "Liquorice"],
  gamay: ["Raspberry", "Red cherry", "Banana", "Violet"],
  "touriga nacional": ["Violet", "Blackberry", "Bergamot", "Rockrose"],
  pinotage: ["Mulberry", "Smoke", "Banana", "Coffee"],
};

const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
const WHITE_GRAPES = new Set(["sauvignon blanc", "chardonnay", "riesling", "chenin blanc", "pinot grigio", "pinot gris", "viognier", "albarino", "semillon"]);

/** Aromas to offer: the grapes' typical ones first, then the style's, without repeats. */
export function aromasFor(style: Style, grapes: string[] = []) {
  const typical = grapes.flatMap((g) => GRAPE_AROMAS[fold(g)] ?? []);
  return { typical: [...new Set(typical)], all: [...new Set([...typical, ...AROMAS[style]])] };
}
