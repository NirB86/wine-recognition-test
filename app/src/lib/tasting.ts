// What the tasting form asks, fitted to the wine: its colour decides the palate questions and the
// colour words (after the WSET systematic approach), its grapes put their typical aromas first.
import type { Palate } from "./types";
import { tk } from "./i18n";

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
  sweetness: tk("Sweetness"), acidity: tk("Acidity"), tannin: tk("Tannin"), body: tk("Body"), alcohol: tk("Alcohol"), mousse: tk("Bubbles"),
};

/** Colour words for the glass (WSET). */
export const COLOURS_FOR: Record<Style, string[]> = {
  red: [tk("Purple"), tk("Ruby"), tk("Garnet"), tk("Tawny")],
  white: [tk("Lemon-green"), tk("Lemon"), tk("Gold"), tk("Amber")],
  rose: [tk("Pink"), tk("Salmon"), tk("Orange")],
  orange: [tk("Gold"), tk("Amber"), tk("Orange")],
  sparkling: [tk("Lemon-green"), tk("Lemon"), tk("Gold"), tk("Pink"), tk("Salmon")],
  sweet: [tk("Lemon"), tk("Gold"), tk("Amber"), tk("Brown")],
  fortified: [tk("Ruby"), tk("Garnet"), tk("Tawny"), tk("Amber"), tk("Brown")],
};

const AROMAS: Record<Style, string[]> = {
  red: [tk("Red cherry"), tk("Raspberry"), tk("Strawberry"), tk("Blackberry"), tk("Plum"), tk("Blackcurrant"), tk("Violet"), tk("Black pepper"), tk("Clove"), tk("Vanilla"), tk("Oak"), tk("Tobacco"), tk("Leather"), tk("Forest floor"), tk("Mushroom"), tk("Earth")],
  white: [tk("Lemon"), tk("Lime"), tk("Green apple"), tk("Pear"), tk("Peach"), tk("Apricot"), tk("Pineapple"), tk("Grapefruit"), tk("Honey"), tk("Blossom"), tk("Grass"), tk("Butter"), tk("Vanilla"), tk("Toast"), tk("Almond"), tk("Mineral")],
  rose: [tk("Strawberry"), tk("Raspberry"), tk("Red cherry"), tk("Redcurrant"), tk("Watermelon"), tk("Peach"), tk("Grapefruit"), tk("Rose"), tk("Blossom"), tk("Herbs"), tk("Mineral")],
  orange: [tk("Apricot"), tk("Orange peel"), tk("Dried peach"), tk("Tea"), tk("Honey"), tk("Ginger"), tk("Nuts"), tk("Herbs"), tk("Bruised apple")],
  sparkling: [tk("Green apple"), tk("Lemon"), tk("Pear"), tk("Red berries"), tk("Brioche"), tk("Toast"), tk("Biscuit"), tk("Almond"), tk("Honey"), tk("Mineral")],
  sweet: [tk("Honey"), tk("Apricot"), tk("Peach"), tk("Orange peel"), tk("Raisin"), tk("Fig"), tk("Caramel"), tk("Saffron"), tk("Ginger"), tk("Vanilla")],
  fortified: [tk("Raisin"), tk("Fig"), tk("Prune"), tk("Blackberry"), tk("Caramel"), tk("Toffee"), tk("Walnut"), tk("Coffee"), tk("Chocolate"), tk("Orange peel")],
};

/** Typical aromas of common grapes, shown first. */
const GRAPE_AROMAS: Record<string, string[]> = {
  "sauvignon blanc": [tk("Gooseberry"), tk("Grapefruit"), tk("Lime"), tk("Passion fruit"), tk("Grass"), tk("Green pepper"), tk("Elderflower"), tk("Flint")],
  chardonnay: [tk("Green apple"), tk("Lemon"), tk("Peach"), tk("Pineapple"), tk("Butter"), tk("Vanilla"), tk("Toast"), tk("Hazelnut")],
  riesling: [tk("Lime"), tk("Green apple"), tk("Peach"), tk("Apricot"), tk("Blossom"), tk("Honey"), tk("Petrol"), tk("Slate")],
  "chenin blanc": [tk("Green apple"), tk("Quince"), tk("Pear"), tk("Honey"), tk("Chamomile"), tk("Wet wool")],
  "pinot grigio": [tk("Pear"), tk("Lemon"), tk("Green apple"), tk("Almond"), tk("Blossom")],
  "pinot gris": [tk("Pear"), tk("Peach"), tk("Honey"), tk("Ginger"), tk("Smoke")],
  "gewurztraminer": [tk("Lychee"), tk("Rose"), tk("Ginger"), tk("Peach"), tk("Orange blossom")],
  viognier: [tk("Apricot"), tk("Peach"), tk("Honeysuckle"), tk("Ginger")],
  albarino: [tk("Peach"), tk("Lemon"), tk("Grapefruit"), tk("Saline"), tk("Blossom")],
  "gruner veltliner": [tk("Green apple"), tk("Lime"), tk("White pepper"), tk("Lentil"), tk("Celery")],
  muscat: [tk("Grape"), tk("Orange blossom"), tk("Peach"), tk("Rose")],
  moscato: [tk("Grape"), tk("Orange blossom"), tk("Peach"), tk("Rose")],
  semillon: [tk("Lemon"), tk("Honey"), tk("Lanolin"), tk("Toast")],
  "pinot noir": [tk("Red cherry"), tk("Raspberry"), tk("Strawberry"), tk("Mushroom"), tk("Forest floor"), tk("Clove")],
  "cabernet sauvignon": [tk("Blackcurrant"), tk("Blackberry"), tk("Green pepper"), tk("Mint"), tk("Cedar"), tk("Vanilla"), tk("Tobacco")],
  merlot: [tk("Plum"), tk("Black cherry"), tk("Blackberry"), tk("Chocolate"), tk("Vanilla"), tk("Clove")],
  "cabernet franc": [tk("Raspberry"), tk("Red cherry"), tk("Green pepper"), tk("Violet"), tk("Graphite")],
  carmenere: [tk("Green pepper"), tk("Plum"), tk("Blackberry"), tk("Paprika"), tk("Spice")],
  syrah: [tk("Blackberry"), tk("Black pepper"), tk("Violet"), tk("Smoke"), tk("Olive"), tk("Leather")],
  shiraz: [tk("Blackberry"), tk("Black pepper"), tk("Plum"), tk("Chocolate"), tk("Eucalyptus"), tk("Vanilla")],
  grenache: [tk("Strawberry"), tk("Raspberry"), tk("White pepper"), tk("Garrigue"), tk("Liquorice")],
  garnacha: [tk("Strawberry"), tk("Raspberry"), tk("White pepper"), tk("Garrigue"), tk("Liquorice")],
  tempranillo: [tk("Red cherry"), tk("Plum"), tk("Leather"), tk("Tobacco"), tk("Vanilla"), tk("Coconut")],
  sangiovese: [tk("Sour cherry"), tk("Plum"), tk("Tomato leaf"), tk("Dried herbs"), tk("Leather")],
  nebbiolo: [tk("Rose"), tk("Tar"), tk("Red cherry"), tk("Dried herbs"), tk("Leather")],
  malbec: [tk("Plum"), tk("Blackberry"), tk("Violet"), tk("Cocoa")],
  zinfandel: [tk("Blackberry jam"), tk("Raisin"), tk("Black pepper"), tk("Liquorice")],
  primitivo: [tk("Blackberry jam"), tk("Raisin"), tk("Black pepper"), tk("Liquorice")],
  gamay: [tk("Raspberry"), tk("Red cherry"), tk("Banana"), tk("Violet")],
  "touriga nacional": [tk("Violet"), tk("Blackberry"), tk("Bergamot"), tk("Rockrose")],
  pinotage: [tk("Mulberry"), tk("Smoke"), tk("Banana"), tk("Coffee")],
};

const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
const WHITE_GRAPES = new Set(["sauvignon blanc", "chardonnay", "riesling", "chenin blanc", "pinot grigio", "pinot gris", "viognier", "albarino", "semillon"]);

/** Aromas to offer: the grapes' typical ones first, then the style's, without repeats. */
export function aromasFor(style: Style, grapes: string[] = []) {
  // The wine list writes some grapes as pairs ("Syrah/Shiraz", "Muscat/Moscato"): try each name.
  const typical = grapes.flatMap((g) => GRAPE_AROMAS[fold(g)] ?? fold(g).split("/").flatMap((p) => GRAPE_AROMAS[p.trim()] ?? []));
  return { typical: [...new Set(typical)], all: [...new Set([...typical, ...AROMAS[style]])] };
}
