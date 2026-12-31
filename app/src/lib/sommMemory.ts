// What the sommelier remembers on this phone: the wines you said you'd get (to ask "how was it?"),
// the kinds you said "not for me" to, and your last answers. localStorage only: small, and nothing
// here needs to sync.
import type { Occasion, Taste } from "./sommelier";

const GOT = "cepage-somm-got", NO = "cepage-somm-no", LAST = "cepage-somm-last";
const read = <T,>(k: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "") ?? fallback; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not allowed */ } };
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** A wine you said you'd get: asked about from the next day (or after "not opened yet", two days later). */
export interface Got { key: string; on: string; askFrom: string }
export const gotList = (): Got[] => read<Got[]>(GOT, []);
export function gotIt(key: string, now = new Date()) {
  const next = new Date(now); next.setDate(next.getDate() + 1);
  write(GOT, [{ key, on: day(now), askFrom: day(next) }, ...gotList().filter((g) => g.key !== key)].slice(0, 20));
}
/** The wine to ask about today, if any (the oldest first), skipping those already rated. */
export function dueGot(rated: Set<string>, now = new Date()): Got | undefined {
  return gotList().filter((g) => g.askFrom <= day(now) && !rated.has(g.key)).sort((a, b) => a.on.localeCompare(b.on))[0];
}
export function snoozeGot(key: string, days = 2, now = new Date()) {
  const d = new Date(now); d.setDate(d.getDate() + days);
  write(GOT, gotList().map((g) => (g.key === key ? { ...g, askFrom: day(d) } : g)));
}
export const forgetGot = (key: string) => write(GOT, gotList().filter((g) => g.key !== key));

/** Kinds of wine you said "not for me" to, with how many times. */
export const noList = (): Record<string, number> => read<Record<string, number>>(NO, {});
export function sayNo(kind: string) { const n = noList(); n[kind] = (n[kind] ?? 0) + 1; write(NO, n); }
export function undoNo(kind: string) { const n = noList(); delete n[kind]; write(NO, n); }
export const clearNo = () => write(NO, {});

/** Your last answers, offered back as one tap. */
export interface Last { occasion: Occasion; food: string; taste?: Taste }
export const lastAnswers = (): Last | null => read<Last | null>(LAST, null);
export const keepLast = (l: Last) => write(LAST, l);

// Travelling: the country you told the sommelier stays until the phone's time zone points to another
// one; then it asks once, "Are you in France now?". "No" is remembered for that time zone's country,
// so a wrong clock or a neighbour in the same time zone asks only once.
const ZONE_NO = "cepage-somm-zone-no";

/** The country to ask about, or null: a saved country, a time zone that names another, not dismissed. */
export function travelAsk(saved: string | null, zoneCountry: string | null, dismissed = read<string | null>(ZONE_NO, null)): string | null {
  if (!saved || !zoneCountry || saved === zoneCountry || dismissed === zoneCountry) return null;
  return zoneCountry;
}

/** "No, still here": don't ask about this country again until the time zone changes. */
export const notTravelling = (zoneCountry: string) => write(ZONE_NO, zoneCountry);
