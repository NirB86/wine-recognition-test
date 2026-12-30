// A log of label scans, kept on this phone only (not synced), to measure how well recognition works
// on real bottles: what was read, what was suggested, what you picked, how long it took.
// Shown and exported in Settings → For testing.
import { db } from "./db";

export interface ScanEntry {
  id: string; // the photo's id
  at: string; // ISO time the scan started
  source: "camera" | "photo"; // the bottle camera (with its label crop), or a picked/other photo
  reader: "claude" | "phone" | "failed";
  ai?: "asked" | "used"; // the phone wasn't sure: the AI reader was asked, and its list used or not
  why?: string; // why the phone read it, or why it failed
  read: string; // what was read, shortened
  seen?: { key: string; like: number }; // the picture looked like a label confirmed before (lib/labelPrint.ts)
  words?: [string, number][];
  he?: [string, number][]; // Hebrew words read, when the Hebrew reader ran
  hebrewSeen?: boolean; // Hebrew counted as a sign of an Israeli wine // phone reader: every word read and how sure it was (0-100), for learning and review
  vintage: number | null;
  suggestions: { key: string; name: string; score: number }[];
  readMs?: number; // time to read the label (and match it)
  reread?: boolean; // the first reading matched weakly, so the label was read again enlarged
  firstScore?: number; // best match score of the first reading
  picture?: number; // the photo's chance of showing wine (lib/bottleCheck.ts)
  hebrew?: boolean; // read again in Hebrew, and the Hebrew words were used
  notWine?: boolean; // the photo did not look like a wine label, so no matches were offered
  totalMs?: number; // time until there were suggestions
  /** What happened: picked the suggestion at this rank (1 = first), added a private wine, or left. */
  outcome: "pending" | "picked" | "private" | "left";
  rank?: number;
  chosen?: string; // the chosen wine's key
}

const KEY = "scanLog";
const MAX = 500;

async function update(fn: (log: ScanEntry[]) => ScanEntry[]) {
  await db.transaction("rw", db.kv, async () => {
    const log = ((await db.kv.get(KEY))?.value as ScanEntry[] | undefined) ?? [];
    await db.kv.put({ key: KEY, value: fn(log).slice(-MAX) });
  });
}

export async function scanLog(): Promise<ScanEntry[]> {
  return ((await db.kv.get(KEY))?.value as ScanEntry[] | undefined) ?? [];
}

export function logScan(e: ScanEntry) {
  return update((log) => [...log.filter((x) => x.id !== e.id), e]).catch(() => {});
}

export function logOutcome(id: string, patch: Partial<ScanEntry>) {
  return update((log) => log.map((x) => (x.id === id ? { ...x, ...patch } : x))).catch(() => {});
}

export async function clearScanLog() {
  await db.kv.delete(KEY);
  await db.kv.delete(LIST_KEY);
}

/** Wine lists read (restaurant lists) and shop receipts (wine lines only): the lines no wine matched are wines the list may lack. They go
 *  with the shared scan log (when sharing is on) so missing wines can be added to the list. */
export interface ListScan { id: string; at: string; kind: "list" | "receipt"; found: number; unmatched: string[] }
const LIST_KEY = "listScanLog";
export async function listScanLog(): Promise<ListScan[]> {
  return ((await db.kv.get(LIST_KEY))?.value as ListScan[] | undefined) ?? [];
}
export async function logListScan(found: number, unmatched: string[], kind: ListScan["kind"] = "list") {
  const lines = [...new Set(unmatched.map((t) => t.replace(/\s+/g, " ").trim()).filter((t) => t.length >= 4 && /\p{L}{3}/u.test(t)))]
    .slice(0, 60).map((t) => t.slice(0, 90));
  if (!lines.length) return;
  const at = new Date().toISOString();
  const e: ListScan = { id: `${kind}-${at}`, at, kind, found, unmatched: lines };
  await db.transaction("rw", db.kv, async () => {
    const log = await listScanLog();
    await db.kv.put({ key: LIST_KEY, value: [...log, e].slice(-100) });
  }).catch(() => {});
}

/** Totals for Settings: scans, right first, in the top 5, no suggestion picked, median time. */
export function summarise(log: ScanEntry[]) {
  const done = log.filter((e) => e.outcome !== "pending");
  const picked = done.filter((e) => e.outcome === "picked");
  const times = log.map((e) => e.totalMs).filter((x): x is number => typeof x === "number").sort((a, b) => a - b);
  return {
    scans: log.length,
    first: picked.filter((e) => e.rank === 1).length,
    top5: picked.filter((e) => (e.rank ?? 99) <= 5).length,
    missed: done.filter((e) => e.outcome === "private").length,
    left: log.filter((e) => e.outcome === "left" || e.outcome === "pending").length,
    medianSec: times.length ? Math.round(times[Math.floor(times.length / 2)] / 100) / 10 : null,
  };
}

/** The log as a spreadsheet (CSV), one scan a row. */
export function toCsv(log: ScanEntry[]): string {
  const cols = ["at", "source", "reader", "outcome", "rank", "chosen", "top suggestion", "top score", "read", "vintage", "read ms", "total ms", "read twice", "first score", "wine picture", "not wine", "why", "ai", "looks like", "second suggestion", "second score"];
  const q = (v: unknown) => {
    const s = v === undefined || v === null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = log.map((e) => [e.at, e.source, e.reader, e.outcome, e.rank, e.chosen, e.suggestions[0]?.name, e.suggestions[0]?.score, e.read, e.vintage, e.readMs, e.totalMs, e.reread ? "yes" : "", e.firstScore, e.picture, e.notWine ? "yes" : "", e.why,
    e.ai, e.seen ? `${e.seen.key} ${e.seen.like}` : "", e.suggestions[1]?.name, e.suggestions[1]?.score].map(q).join(","));
  return [cols.join(","), ...rows].join("\n");
}
