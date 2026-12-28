// Taste levels: earned by tasting, not by adding wines. A level asks for different wines (the same
// wine again doesn't count), for width (grapes, countries, styles), for care (aromas noted) and for
// time (tastings in different months), so it reflects experience and can't be reached in one evening.
import { kindOf } from "./serving";
import { tk } from "./i18n";

export interface Tasted { wineKey: string; type: string; grapes: string[]; country: string; date: string; aromas: string[] }
export type Need = "wines" | "grapes" | "countries" | "styles" | "noted" | "months";
export interface Level { n: number; name: string; needs: Partial<Record<Need, number>> }

export const LEVELS: Level[] = [
  { n: 1, name: tk("First sips"), needs: { wines: 1 } },
  { n: 2, name: tk("Taster"), needs: { wines: 3 } },
  { n: 3, name: tk("Explorer"), needs: { wines: 10, grapes: 5, countries: 3, styles: 2, months: 2 } },
  { n: 4, name: tk("Connoisseur"), needs: { wines: 25, grapes: 10, countries: 5, styles: 3, noted: 10, months: 4 } },
  { n: 5, name: tk("Seasoned palate"), needs: { wines: 60, grapes: 20, countries: 10, styles: 5, noted: 30, months: 9 } },
];

/** Classic grapes and countries to suggest next, most common first. */
const CLASSIC_GRAPES = ["Cabernet Sauvignon", "Chardonnay", "Pinot Noir", "Sauvignon Blanc", "Merlot", "Syrah/Shiraz", "Riesling", "Tempranillo", "Sangiovese", "Grenache", "Malbec", "Chenin Blanc", "Nebbiolo", "Pinot Grigio", "Cabernet Franc", "Gewürztraminer", "Zinfandel", "Viognier", "Albariño", "Carignan"];
const CLASSIC_COUNTRIES = ["France", "Italy", "Spain", "Israel", "United States", "Australia", "Portugal", "Germany", "Argentina", "Chile", "New Zealand", "South Africa", "Austria", "Greece"];
const STYLE_NAMES: Record<string, string> = { red: "Red", white: "White", rose: "Rosé", sparkling: "Sparkling", sweet: "Dessert" };

export function statsOf(ts: Tasted[]): Record<Need, number> & { have: { grapes: Set<string>; countries: Set<string>; styles: Set<string> } } {
  const grapes = new Set<string>(), countries = new Set<string>(), styles = new Set<string>(), months = new Set<string>(), wines = new Set<string>();
  let noted = 0;
  for (const t of ts) {
    wines.add(t.wineKey);
    t.grapes.forEach((g) => grapes.add(g));
    if (t.country) countries.add(t.country);
    const k = kindOf(t.type);
    styles.add(k === "fortified" ? "sweet" : k);
    if (t.date) months.add(t.date.slice(0, 7));
    if (t.aromas.length >= 2) noted++;
  }
  return { wines: wines.size, grapes: grapes.size, countries: countries.size, styles: styles.size, noted, months: months.size, have: { grapes, countries, styles } };
}

export interface Progress {
  level: Level | null;
  next: Level | null;
  /** For the next level: each need with what you have. */
  steps: { need: Need; have: number; want: number }[];
  /** A concrete next step: a grape, a country or a style you haven't tasted, or what's missing. */
  hint: { kind: Need; what?: string } | null;
}

export function progressOf(ts: Tasted[]): Progress {
  const s = statsOf(ts);
  const meets = (l: Level) => (Object.entries(l.needs) as [Need, number][]).every(([k, v]) => s[k] >= v);
  let level: Level | null = null;
  for (const l of LEVELS) { if (meets(l)) level = l; else break; }
  const next = LEVELS[(level?.n ?? 0)] ?? null;
  const steps = next ? (Object.entries(next.needs) as [Need, number][]).map(([need, want]) => ({ need, have: Math.min(s[need], want), want })) : [];
  // the hint: the need furthest from done (by share), made concrete where we can
  const open = steps.filter((x) => x.have < x.want).sort((a, b) => a.have / a.want - b.have / b.want);
  const pick = open.find((x) => x.need !== "wines" && x.need !== "months") ?? open[0];
  let hint: Progress["hint"] = null;
  if (pick) {
    const what = pick.need === "grapes" ? CLASSIC_GRAPES.find((g) => !s.have.grapes.has(g))
      : pick.need === "countries" ? CLASSIC_COUNTRIES.find((c) => !s.have.countries.has(c))
      : pick.need === "styles" ? Object.entries(STYLE_NAMES).find(([k]) => !s.have.styles.has(k))?.[1]
      : undefined;
    hint = { kind: pick.need, what };
  }
  return { level, next, steps, hint };
}
