// The aroma wheel: eight families of smells and tastes, in words someone new to wine knows.
// Spin it, stop on one, and it shows which of your wines have that taste (what you noted, or what
// their grape usually has), and a grape to try next. Aromas are the tasting form's own words.
import { tk } from "./i18n";
import { aromasFor, styleOf } from "./tasting";

export interface Family {
  id: string;
  name: string;
  /** One plain line: what it's like, and where it's found. */
  like: string;
  colour: string;
  ink: string;
  aromas: string[];
  /** Grapes known for it, best known first; the wine type that goes with each. */
  grapes: [string, string][];
}

export const FAMILIES: Family[] = [
  { id: "red", name: tk("Red fruit"), like: tk("Cherries, raspberries and strawberries. Often light, juicy reds."), colour: "#c4505a", ink: "#fff",
    aromas: ["Red cherry", "Raspberry", "Strawberry", "Redcurrant", "Red berries", "Sour cherry", "Watermelon"],
    grapes: [["Pinot Noir", "Red"], ["Grenache", "Red"], ["Gamay", "Red"], ["Sangiovese", "Red"], ["Tempranillo", "Red"]] },
  { id: "dark", name: tk("Dark fruit"), like: tk("Blackberries, plums and blackcurrant. Usually fuller, deeper reds."), colour: "#5a2848", ink: "#fff",
    aromas: ["Blackberry", "Plum", "Blackcurrant", "Black cherry", "Blackberry jam", "Mulberry", "Prune"],
    grapes: [["Merlot", "Red"], ["Cabernet Sauvignon", "Red"], ["Malbec", "Red"], ["Syrah", "Red"], ["Zinfandel", "Red"]] },
  { id: "citrus", name: tk("Citrus"), like: tk("Lemon, lime, green apple and fresh grass. Crisp, refreshing whites."), colour: "#e6c24a", ink: "#2b2622",
    aromas: ["Lemon", "Lime", "Grapefruit", "Green apple", "Gooseberry", "Grass", "Passion fruit", "Pear"],
    grapes: [["Sauvignon Blanc", "White"], ["Riesling", "White"], ["Albarino", "White"], ["Pinot Grigio", "White"], ["Gruner Veltliner", "White"]] },
  { id: "flowers", name: tk("Flowers"), like: tk("Roses, violets and blossom. Perfumed wines, white or red."), colour: "#d49ac0", ink: "#2b2622",
    aromas: ["Violet", "Rose", "Blossom", "Elderflower", "Orange blossom", "Honeysuckle", "Chamomile", "Lychee"],
    grapes: [["Gewurztraminer", "White"], ["Muscat", "White"], ["Viognier", "White"], ["Nebbiolo", "Red"], ["Malbec", "Red"]] },
  { id: "spice", name: tk("Spice"), like: tk("Pepper, clove and liquorice. Warming wines, often red."), colour: "#b0603e", ink: "#fff",
    aromas: ["Black pepper", "White pepper", "Clove", "Ginger", "Liquorice", "Spice", "Paprika", "Mint", "Eucalyptus"],
    grapes: [["Syrah", "Red"], ["Shiraz", "Red"], ["Grenache", "Red"], ["Zinfandel", "Red"], ["Gruner Veltliner", "White"]] },
  { id: "oak", name: tk("Oak & vanilla"), like: tk("Vanilla, toast, butter and coconut, from ageing in oak barrels."), colour: "#c4a27a", ink: "#2b2622",
    aromas: ["Vanilla", "Oak", "Toast", "Butter", "Coconut", "Cedar", "Brioche", "Biscuit", "Hazelnut", "Smoke", "Coffee", "Chocolate", "Cocoa"],
    grapes: [["Chardonnay", "White"], ["Tempranillo", "Red"], ["Cabernet Sauvignon", "Red"], ["Shiraz", "Red"]] },
  { id: "earth", name: tk("Earth"), like: tk("Mushroom, leather, herbs and wet stone. Savoury, often older wines."), colour: "#7d8463", ink: "#fff",
    aromas: ["Earth", "Mushroom", "Forest floor", "Leather", "Tobacco", "Herbs", "Dried herbs", "Garrigue", "Olive", "Mineral", "Flint", "Slate", "Tar", "Graphite"],
    grapes: [["Pinot Noir", "Red"], ["Sangiovese", "Red"], ["Nebbiolo", "Red"], ["Tempranillo", "Red"], ["Cabernet Franc", "Red"]] },
  { id: "honey", name: tk("Honey"), like: tk("Honey, apricot, peach and caramel. Rich whites and sweet wines."), colour: "#e2a64e", ink: "#2b2622",
    aromas: ["Honey", "Apricot", "Peach", "Caramel", "Toffee", "Fig", "Raisin", "Dried peach", "Saffron", "Pineapple", "Quince"],
    grapes: [["Chenin Blanc", "White"], ["Riesling", "White"], ["Viognier", "White"], ["Semillon", "White"], ["Muscat", "Dessert"]] },
];

export interface WheelWine { key: string; name: string; type: string; grapes: string[]; noted: string[] }
export interface Match { key: string; name: string; noted: string[]; usual: string[]; score: number }

/** Your wines with this family's taste: what you noted counts twice what the grape usually has. */
export function winesFor(f: Family, wines: WheelWine[], limit = 3): Match[] {
  const fam = new Set(f.aromas);
  return wines.map((w) => {
    const noted = [...new Set(w.noted)].filter((a) => fam.has(a));
    const usual = aromasFor(styleOf(w.type, w.grapes), w.grapes).typical.filter((a) => fam.has(a) && !noted.includes(a));
    return { key: w.key, name: w.name, noted, usual, score: noted.length * 2 + usual.length };
  }).filter((m) => m.score > 0).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, limit);
}

/** How the wine list spells a grape, where it differs (for Find's grape filter). */
const LIST_NAME: Record<string, string> = { Syrah: "Syrah/Shiraz", Shiraz: "Syrah/Shiraz", Muscat: "Muscat/Moscato", Gamay: "Gamay Noir" };
export const listName = (grape: string) => LIST_NAME[grape] ?? grape;

/** A grape known for this family that isn't among your wines yet (else the best known one). */
export function tryNext(f: Family, wines: WheelWine[]): [string, string] {
  const fold = (g: string) => g.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const had = new Set(wines.flatMap((w) => w.grapes.flatMap((g) => [fold(g), ...fold(g).split("/").map((p) => p.trim())])));
  return f.grapes.find(([g]) => !had.has(fold(g))) ?? f.grapes[0];
}

/** Turning: which family is under the pointer at the top for a rotation in degrees. */
export function familyAt(rotation: number, n = FAMILIES.length): number {
  const step = 360 / n;
  return (((Math.round(-rotation / step) % n) + n) % n);
}
