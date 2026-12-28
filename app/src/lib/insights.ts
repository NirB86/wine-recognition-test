// The taste profile in a few lines you can act on: what you love (find more), what to try next (a grape
// people who like yours usually like too), what's less your thing, your go-to country, and how many more
// ratings would sharpen it. From your own tastings only.
import { tk } from "./i18n";

export interface Tasted { grapes: string[]; country: string; type: string; ratings: number[] }
export interface Insight { kind: "love" | "next" | "skip" | "country" | "more"; text: string; vars: Record<string, string | number>; to?: string; action?: string }

/** "If you like X, try Y": common sommelier neighbours, best first. Names as in the wine list. */
export const NEXT_GRAPE: Record<string, string[]> = {
  "Cabernet Sauvignon": ["Malbec", "Cabernet Franc", "Carmenère"],
  "Merlot": ["Cabernet Franc", "Carmenère", "Tempranillo"],
  "Pinot Noir": ["Gamay Noir", "Nebbiolo", "Grenache"],
  "Syrah/Shiraz": ["Grenache", "Malbec", "Petite Sirah"],
  "Malbec": ["Syrah/Shiraz", "Carmenère", "Zinfandel"],
  "Tempranillo": ["Sangiovese", "Grenache", "Merlot"],
  "Sangiovese": ["Tempranillo", "Nebbiolo", "Barbera"],
  "Grenache": ["Syrah/Shiraz", "Tempranillo", "Pinot Noir"],
  "Zinfandel": ["Syrah/Shiraz", "Malbec", "Grenache"],
  "Cabernet Franc": ["Merlot", "Cabernet Sauvignon", "Pinot Noir"],
  "Carmenère": ["Merlot", "Malbec", "Cabernet Franc"],
  "Nebbiolo": ["Sangiovese", "Pinot Noir", "Barbera"],
  "Sauvignon Blanc": ["Verdejo", "Grüner Veltliner", "Albariño"],
  "Chardonnay": ["Viognier", "Chenin Blanc", "Pinot Blanc"],
  "Riesling": ["Gewürztraminer", "Chenin Blanc", "Grüner Veltliner"],
  "Pinot Grigio": ["Albariño", "Sauvignon Blanc", "Grüner Veltliner"],
  "Chenin Blanc": ["Chardonnay", "Riesling", "Viognier"],
  "Viognier": ["Chardonnay", "Gewürztraminer", "Chenin Blanc"],
  "Gewürztraminer": ["Riesling", "Viognier", "Muscat/Moscato"],
};

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function groups(items: Tasted[], keys: (i: Tasted) => string[]) {
  const m = new Map<string, number[]>();
  for (const i of items) for (const k of new Set(keys(i).filter(Boolean))) m.set(k, [...(m.get(k) ?? []), ...i.ratings]);
  return [...m].map(([name, rs]) => ({ name, n: rs.length, avg: avg(rs) }));
}

export function tasteInsights(items: Tasted[]): Insight[] {
  const rated = items.filter((i) => i.ratings.length);
  const n = rated.reduce((k, i) => k + i.ratings.length, 0);
  if (!n) return [];
  const out: Insight[] = [];
  const grapes = groups(rated, (i) => i.grapes);
  const enough = (g: { n: number }) => g.n >= (n >= 6 ? 2 : 1);
  const love = grapes.filter((g) => enough(g) && g.avg >= 3.5).sort((a, b) => b.avg - a.avg || b.n - a.n)[0];
  if (love) {
    out.push({ kind: "love", text: tk("You love {grape}: ★ {avg} on average."), vars: { grape: love.name, avg: love.avg.toFixed(1) },
      to: `/find?grape=${encodeURIComponent(love.name)}&show=1`, action: tk("Find more {grape}") });
    const tasted = new Set(grapes.map((g) => g.name));
    const next = (NEXT_GRAPE[love.name] ?? []).find((g) => !tasted.has(g));
    if (next) out.push({ kind: "next", text: tk("Try {next} next: people who love {grape} usually like it too."), vars: { next, grape: love.name },
      to: `/find?grape=${encodeURIComponent(next)}&show=1`, action: tk("See {next} wines") });
  }
  const skip = [...grapes.filter((g) => g.n >= 2 && g.avg <= 3 && g.name !== love?.name).map((g) => ({ ...g, what: g.name }))]
    .sort((a, b) => a.avg - b.avg)[0];
  if (skip) out.push({ kind: "skip", text: tk("Less your thing: {what} (★ {avg}). Pick something else when choosing."), vars: { what: skip.what, avg: skip.avg.toFixed(1) } });
  const country = groups(rated, (i) => [i.country]).filter((c) => c.n >= 2).sort((a, b) => b.avg - a.avg || b.n - a.n)[0];
  if (country && country.avg >= 3.5) out.push({ kind: "country", text: tk("Your go-to country: {country} (★ {avg})."), vars: { country: country.name, avg: country.avg.toFixed(1) },
    to: `/find?country=${encodeURIComponent(country.name)}&show=1`, action: tk("More from {country}") });
  if (n < 10) out.push({ kind: "more", text: tk("Rate {n} more wines and this gets sharper."), vars: { n: 10 - n }, to: "/capture", action: tk("Scan a bottle") });
  return out;
}
