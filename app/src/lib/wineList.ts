// A restaurant's wine list, photographed: the text lines read on the phone become rows (words on one
// height together, so "Yarden Merlot ........ 240" is one row), cleaned of prices, dots and glass/bottle
// words, with the year kept. Rows that are only headings ("Red wines", "Cabernet Sauvignon") are skipped.
// A wine written on two lines (winery, then the wine) is tried as both lines together too.
import { yearIn } from "./text";

export interface ReadLine { text: string; box: [number, number][] }
/** alone: false for a grape on its own line, looked up only joined to the line above. */
export interface Row { text: string; year: number | null; price: string; y: number; alone: boolean }

const HEADING = new Set(["red", "reds", "white", "whites", "rose", "rosé", "rosés", "roses", "sparkling", "bubbles", "dessert", "sweet",
  "port", "wine", "wines", "by", "the", "glass", "bottle", "bottles", "half", "magnum", "list", "of", "and", "de", "vins", "vino", "vini",
  "house", "our", "selection", "local", "israel", "israeli", "france", "french", "italy", "italian", "spain", "spanish", "champagne", "orange"]);

/** Price-like and filler bits: "₪180", "180 NIS", "45/180", "....", "|", "gl", "btl". */
const priceOf = (t: string) => (t.match(/(?:[₪$€£]\s?\d{2,4}(?:[.,]\d{1,2})?|\b\d{2,4}(?:[.,]\d{1,2})?\s?(?:₪|nis|ils|\$|€|£)|\b\d{2,4}\s?\/\s?\d{2,4}\b|\b\d{2,4}(?:[.,]\d{2})?\s*$)/i)?.[0] ?? "").trim();

/** The reader drops spaces in small print: "CloudyBaySauvignonBlanc2023" becomes "Cloudy Bay Sauvignon Blanc 2023". */
export const unglue = (t: string) => t.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2").replace(/(\p{L})(\d)/gu, "$1 $2").replace(/(\d)(\p{L})/gu, "$1 $2");

export function cleanRow(raw: string): { text: string; year: number | null; price: string } {
  const t = unglue(raw);
  const year = yearIn(t);
  const price = priceOf(t.replace(/\b(19[5-9]\d|20[0-4]\d)\b/g, " "));
  const text = t
    .replace(/\b(19[5-9]\d|20[0-4]\d)\b/g, " ")
    .replace(/[₪$€£]\s?\d+([.,]\d+)?|\d+([.,]\d+)?\s?(₪|nis|ils)\b/gi, " ")
    .replace(/\b\d+\s?\/\s?\d+\b/g, " ")
    .replace(/\b\d+([.,]\d+)?\b/g, " ")
    .replace(/\b(gl|btl|glass|bottle|cl|ml|\d+cl)\b/gi, " ")
    .replace(/[.·•…_|*~=]{2,}|[|•·*]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { text, year, price };
}

const lowWords = (text: string) => text.toLowerCase().replace(/[^\p{L}\s'-]/gu, " ").replace(/\s+/g, " ").trim();

/** A heading ("Red wines", "By the glass"): nothing that names a wine. */
export function isHeading(text: string, grapes: Set<string>): boolean {
  const low = lowWords(text);
  if (!low || (low.match(/\p{L}/gu) ?? []).length < 4) return true;
  if (isGrapeOnly(text, grapes)) return false;
  const words = low.split(" ");
  return words.every((w) => HEADING.has(w)) || (words.length === 1 && words[0].length < 5);
}

/** Only grape (and heading) words: "Cabernet Sauvignon". Not a wine alone, but the second line of one. */
export function isGrapeOnly(text: string, grapes: Set<string>): boolean {
  const low = lowWords(text);
  if (grapes.has(low)) return true;
  const words = low.split(" ");
  return words.some((w) => grapes.has(w)) && words.every((w) => HEADING.has(w) || grapes.has(w));
}

/** Misread print: mostly symbols, or broken into single letters. */
export function noisy(t: string): boolean {
  const chars = t.replace(/\s/g, "");
  const letters = (t.match(/[\p{L}\d.,₪$€£'’&-]/gu) ?? []).length;
  const words = t.split(/\s+/).filter(Boolean);
  return letters < 0.85 * chars.length || words.filter((w) => w.length === 1).length >= 2;
}

const mid = (b: [number, number][]) => b.reduce((s, p) => s + p[1], 0) / b.length;
const height = (b: [number, number][]) => Math.max(...b.map((p) => p[1])) - Math.min(...b.map((p) => p[1]));
const left = (b: [number, number][]) => Math.min(...b.map((p) => p[0]));

/** Lines at the same height (within half a line) as one text, read left to right; top to bottom. */
export function groupLines(lines: ReadLine[]): { text: string; y: number }[] {
  const sorted = lines.filter((l) => l.text.trim() && l.box.length).sort((a, b) => mid(a.box) - mid(b.box));
  const groups: ReadLine[][] = [];
  for (const l of sorted) {
    const g = groups[groups.length - 1];
    if (g && Math.abs(mid(g[0].box) - mid(l.box)) < Math.max(6, height(g[0].box) * 0.5)) g.push(l);
    else groups.push([l]);
  }
  return groups.map((g) => ({ text: g.sort((a, b) => left(a.box) - left(b.box)).map((l) => l.text).join(" "), y: mid(g[0].box) }));
}

/** Lines into rows: those at the same height (within half a line) are one row, read left to right. */
export function rowsOf(lines: ReadLine[], grapes: Set<string> = new Set()): Row[] {
  const rows: Row[] = [];
  for (const { text: raw, y } of groupLines(lines)) {
    const c = cleanRow(raw);
    if (isHeading(c.text, grapes) || noisy(raw)) continue;
    rows.push({ ...c, y, alone: !isGrapeOnly(c.text, grapes) });
  }
  return rows;
}

/** What to look up for each row: the row, and the row with the next one (a wine written on two lines). */
export function queriesOf(rows: Row[]): { text: string; rows: number[]; year: number | null; price: string }[] {
  const out: { text: string; rows: number[]; year: number | null; price: string }[] = [];
  rows.forEach((r, i) => {
    if (r.alone) out.push({ text: r.text, rows: [i], year: r.year, price: r.price });
    const n = rows[i + 1];
    if (r.alone && n && !r.price && n.text.split(" ").length <= 5) out.push({ text: `${r.text} ${n.text}`, rows: [i, i + 1], year: n.year ?? r.year, price: n.price });
  });
  return out;
}
