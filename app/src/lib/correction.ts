// A scan that found the wrong wines, followed by a search for the right one: what the scan read is kept
// for a short while (in memory only), so the wine found can be confirmed as "the bottle I just scanned"
// and its label learned, as when a suggestion is confirmed (lib/learned.ts, lib/labelMemory.ts).
import { db, ensureWine } from "./db";
import { rememberLabel, rememberPicture } from "./labelMemory";
import { logOutcome } from "./scanLog";

interface Pending { words: [string, number][]; picture: Blob | null; photoId: string | null; at: number; no: Set<string> }
let pending: Pending | null = null;
const FOR_MS = 15 * 60_000;

/** Leaving a scan to type the name: keep what it read. */
export function keepScan(words: [string, number][] | undefined, picture: Blob | null, photoId: string | null) {
  pending = (words?.length || picture) ? { words: words ?? [], picture, photoId, at: Date.now(), no: new Set() } : null;
}

/** Ask on this wine's page? Only within 15 minutes of the scan, and not after "No" for it. */
export function askAbout(key: string, now = Date.now()): boolean {
  if (pending && now - pending.at > FOR_MS) pending = null;
  return !!pending && !pending.no.has(key);
}

export function notThis(key: string) { pending?.no.add(key); }

/** "Yes, this is the bottle I scanned": learn its label, note it in the scan log, and stop asking. */
export async function confirmScan(w: Parameters<typeof ensureWine>[0]): Promise<void> {
  const p = pending;
  if (!p) return;
  pending = null;
  await ensureWine(w);
  if (p.words.length) await rememberLabel(w.key, p.words).catch(() => {});
  if (p.picture) await rememberPicture(w.key, p.picture).catch(() => {});
  const stored = await db.wines.get(w.key);
  if (p.photoId && stored && !stored.labelPhotoId) await db.wines.update(w.key, { labelPhotoId: p.photoId });
  if (p.photoId) void logOutcome(p.photoId, { outcome: "picked", chosen: w.key, rank: undefined });
}
