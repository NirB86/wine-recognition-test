// The glass guide: five glasses by plain name (the expert name is in the text), which wines go in each,
// how much to pour, how many swirls and how cold. Common sommelier practice, in plain words.
import { tk } from "./i18n";
import { GLASSES } from "./glass";
import { styleOf } from "./tasting";
import { grapeTannin } from "./serving";

export type GuideGlass = "tall" | "round" | "medium" | "narrow" | "small";

export interface GlassInfo {
  id: GuideGlass;
  name: string;      // plain: "Big tall glass"
  called: string;    // "This glass is called a Bordeaux glass."
  forWhat: string;   // which wines, in words
  short: string;     // for the row of shortcuts
  grapes: string[];  // examples
  pour: string;
  fill: number;      // how full to draw it, 0-1 of the bowl's height
  swirls: number;    // 0 = don't swirl
  swirl: string;
  temp: string;
  why: string;
  shape: number[];
}

export const GUIDE: GlassInfo[] = [
  { id: "tall", short: tk("Bold reds"), name: tk("Big tall glass"), called: tk("This glass is called a Bordeaux glass."),
    forWhat: tk("Full, bold reds"), grapes: ["Cabernet Sauvignon", "Merlot", "Syrah", "Malbec", "Tempranillo"],
    pour: tk("A third of the glass (about 150 ml)"), fill: 0.3, swirls: 5, swirl: tk("5–6 swirls, then smell. Bold reds open up with air."),
    temp: "16–18 °C", why: tk("The big bowl gives the wine air; the tall sides send the smell to your nose."), shape: GLASSES.red.c },
  { id: "round", short: tk("Light reds"), name: tk("Big round glass"), called: tk("This glass is called a Burgundy glass (or a balloon)."),
    forWhat: tk("Light, fragrant reds, and rich whites"), grapes: ["Pinot Noir", "Gamay", "Nebbiolo", "Oaked Chardonnay"],
    pour: tk("Up to the widest part (about 150 ml)"), fill: 0.22, swirls: 3, swirl: tk("3–4 gentle swirls. The smell is delicate: keep your nose close."),
    temp: "13–16 °C", why: tk("The wide bowl gathers the delicate smells of light wines."), shape: [34, 52, 0, 160, 34, 192, 110, 194] },
  { id: "medium", short: tk("Whites & rosé"), name: tk("Medium glass"), called: tk("This glass is called a white wine glass."),
    forWhat: tk("Whites and rosé"), grapes: ["Sauvignon Blanc", "Riesling", "Pinot Grigio", "Chardonnay", "Rosé"],
    pour: tk("A third of the glass (about 120 ml)"), fill: 0.32, swirls: 2, swirl: tk("2–3 swirls are enough. Fresh wines smell clearly already."),
    temp: "7–12 °C", why: tk("A smaller bowl keeps the wine cool and fresh for longer."), shape: GLASSES.white.c },
  { id: "narrow", short: tk("Bubbles"), name: tk("Tall narrow glass"), called: tk("This glass is called a flute. A tulip glass, wider in the middle, is even better."),
    forWhat: tk("Bubbles"), grapes: ["Champagne", "Cava", "Prosecco", "Crémant"],
    pour: tk("Two-thirds, slowly, with the glass tilted (about 120 ml)"), fill: 0.62, swirls: 0, swirl: tk("No swirling: it chases the bubbles away. Just smell and sip."),
    temp: "6–8 °C", why: tk("A narrow glass keeps the bubbles going for longer."), shape: GLASSES.sparkling.c },
  { id: "small", short: tk("Sweet & port"), name: tk("Small glass"), called: tk("This glass is called a dessert or port glass."),
    forWhat: tk("Sweet wines, port and sherry"), grapes: ["Port", "Sauternes", "Sherry", "Moscato"],
    pour: tk("A small pour (60–90 ml): these wines are rich"), fill: 0.38, swirls: 1, swirl: tk("1–2 gentle swirls."),
    temp: tk("Sweet wines 6–10 °C, port 14–18 °C"), why: tk("Sweet and strong wines are sipped slowly, in small amounts."), shape: GLASSES.dessert.c },
];

export const glassInfo = (id: GuideGlass) => GUIDE.find((g) => g.id === id)!;

const LIGHT_RED = /pinot noir|gamay|nebbiolo|grenache|garnacha|zweigelt|frappato|schiava|cinsault|pinot nero|sp[aä]tburgunder/i;
const RICH_WHITE = /chardonnay|viognier|marsanne|roussanne|s[ée]millon/i;

/** Which glass a wine goes in. */
export function guideGlassFor(type: string, grapes: string[] = [], name = ""): GuideGlass {
  const s = styleOf(type, grapes);
  if (s === "sparkling") return "narrow";
  if (s === "sweet" || s === "fortified") return "small";
  if (s === "red") {
    const g = grapes.join(" ");
    if (LIGHT_RED.test(g) || (!g && LIGHT_RED.test(name))) return "round";
    const t = grapeTannin(grapes);
    return t !== null && t <= 1 ? "round" : "tall";
  }
  if (s === "white" && /oak|barrique|r[ée]serve|meursault|montrachet/i.test(name) && RICH_WHITE.test(grapes.join(" ") + " " + name)) return "round";
  return "medium";
}
