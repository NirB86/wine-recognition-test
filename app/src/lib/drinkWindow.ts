// When a bottle is usually at its best, from its style, grapes, region, name and vintage: general
// guidance (fresh whites and rosés within a few years, big reds later and longer, vintage port decades),
// shown as an estimate. A window you set yourself always comes first. No estimate for non-vintage wines.
import { kindOf } from "./serving";

export interface WindowInput { type: string; grapes?: string[]; name?: string; region?: string; country?: string }
export interface DrinkWindow { from: number; to: number; estimated: boolean }

const has = (xs: string[], ...words: string[]) => xs.some((x) => words.some((w) => x.includes(w)));

/** Years after the vintage: [from, to]. */
function span(w: WindowInput): [number, number] {
  const kind = kindOf(w.type);
  const g = (w.grapes ?? []).map((x) => x.toLowerCase());
  const name = (w.name ?? "").toLowerCase();
  const place = `${w.region ?? ""} ${w.name ?? ""}`.toLowerCase();
  const premium = /\b(reserv[ae]|riserva|grand vin|gran |grande|single vineyard|premier cru|1er cru|grand cru|icon|flagship)/.test(name);
  if (kind === "rose") return [0, 2];
  if (kind === "sparkling") return /champagne/.test(place) || w.country === "France" && /millésim|vintage/.test(name) ? [3, 10] : [0, 3];
  if (kind === "fortified") return /vintage/.test(name) && !/late bottled|lbv/.test(name) ? [10, 40] : [0, 8];
  if (kind === "sweet") return /sauternes|barsac|tokaj|trockenbeeren|beerenauslese|eiswein|ice ?wine/.test(place) ? [3, 25] : [1, 10];
  if (kind === "white") {
    if (has(g, "riesling")) return /mosel|rhein|nahe|pfalz|alsace|wachau|kamptal|clare|eden/.test(place) || premium ? [2, 15] : [1, 8];
    if (has(g, "chenin")) return [1, 10];
    if (has(g, "chardonnay")) return /grand cru/.test(name) ? [4, 15] : /premier cru|1er cru|meursault|puligny|chassagne|corton/.test(place) ? [3, 10] : premium ? [1, 7] : [0, 5];
    if (has(g, "sémillon", "semillon")) return [2, 12];
    if (has(g, "sauvignon", "pinot grigio", "pinot gris", "albariño", "albarino", "verdejo", "muscat", "moscato", "gewürz", "gewurz", "grüner", "gruner", "vermentino", "colombard")) return premium ? [0, 5] : [0, 3];
    return premium ? [1, 6] : [0, 4];
  }
  // reds (and orange wines)
  let r: [number, number];
  if (/barolo|barbaresco/.test(place) || has(g, "nebbiolo")) r = [6, 20];
  else if (/brunello|taurasi|amarone/.test(place)) r = [5, 18];
  else if (/gran reserva/.test(name)) r = [5, 20];
  else if (/bordeaux|pauillac|margaux|saint-julien|saint-estèphe|saint-émilion|pomerol|pessac/.test(place)) r = [4, 15];
  else if (/burgundy|bourgogne|côte de nuits|cote de nuits|côte de beaune/.test(place) && has(g, "pinot noir")) r = [3, 12];
  else if (has(g, "cabernet sauvignon", "petit verdot", "tannat", "mourvèdre", "monastrell", "aglianico", "sagrantino")) r = [3, 12];
  else if (has(g, "syrah", "shiraz", "cabernet franc", "tempranillo", "sangiovese", "malbec", "touriga", "carignan", "petite sirah")) r = [2, 10];
  else if (has(g, "gamay", "dolcetto", "lambrusco", "frappato", "schiava", "beaujolais")) r = [0, 4];
  else if (has(g, "pinot noir", "grenache", "garnacha", "merlot", "zinfandel", "primitivo", "barbera", "carmenère", "carmenere", "pinotage")) r = [1, 7];
  else r = [1, 6];
  if (premium && r[1] < 20) r = [r[0] + 1, r[1] + 4];
  return r;
}

/** The usual window for this vintage; null for a non-vintage wine. */
export function usualWindow(w: WindowInput, year: number): DrinkWindow | null {
  if (!year || year < 1900) return null;
  const [a, b] = span(w);
  return { from: year + a, to: year + b, estimated: true };
}

/** Your own window if you set one (either year), else the usual one. */
export function windowFor(w: WindowInput, v: { year: number; drinkFrom?: number; drinkTo?: number }): DrinkWindow | null {
  if (v.drinkFrom || v.drinkTo) {
    const est = usualWindow(w, v.year);
    return { from: v.drinkFrom ?? est?.from ?? v.year, to: v.drinkTo ?? est?.to ?? 0, estimated: false };
  }
  return usualWindow(w, v.year);
}

export type Due = "past" | "soon" | "ready" | "wait";
/** past: after its window; soon: its last year now or next; ready: in it; wait: not yet. */
export function dueOf(win: DrinkWindow, thisYear = new Date().getFullYear()): Due {
  if (win.to && thisYear > win.to) return "past";
  if (thisYear < win.from) return "wait";
  if (win.to && win.to - thisYear <= 1) return "soon";
  return "ready";
}

/** Bottles to open: the vintages you own that are past their window or in its last year, worst first.
 *  Snoozed ones ("remind me later") are left out until the snooze ends. */
export interface DueBottle { key: string; year: number; bottles: number; win: DrinkWindow; due: "past" | "soon" }
export function dueBottles(
  wines: Map<string, WindowInput>, vintages: { wineKey: string; year: number; bottles?: number; drinkFrom?: number; drinkTo?: number }[],
  snoozed: Record<string, string> = {}, today = new Date().toISOString().slice(0, 10), thisYear = Number(today.slice(0, 4)),
): DueBottle[] {
  const out: DueBottle[] = [];
  for (const v of vintages) {
    const w = wines.get(v.wineKey);
    if (!w || (v.bottles ?? 0) <= 0) continue;
    if ((snoozed[`${v.wineKey}|${v.year}`] ?? "") > today) continue;
    const win = windowFor(w, v);
    if (!win) continue;
    const due = dueOf(win, thisYear);
    if (due === "past" || due === "soon") out.push({ key: v.wineKey, year: v.year, bottles: v.bottles!, win, due });
  }
  return out.sort((a, b) => (a.due === b.due ? 0 : a.due === "past" ? -1 : 1) || a.win.to - b.win.to);
}
