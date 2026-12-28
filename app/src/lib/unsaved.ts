// A wine opened from a scan but not kept (no tasting, no "Want to try", no bottle) would be lost:
// the app asks whether to save it, on leaving its page and, if left another way, on the home screen.
const K = "cepage-unsaved-scan";
const DAYS = 3;

export interface Unsaved { key: string; name: string; at: number }

export function markUnsaved(key: string, name: string) {
  try { localStorage.setItem(K, JSON.stringify({ key, name, at: Date.now() })); } catch { /* private mode */ }
}
export function readUnsaved(): Unsaved | null {
  try {
    const u = JSON.parse(localStorage.getItem(K) ?? "null") as Unsaved | null;
    return u && Date.now() - u.at < DAYS * 864e5 ? u : null;
  } catch { return null; }
}
export function clearUnsaved(key?: string) {
  try { if (!key || readUnsaved()?.key === key) localStorage.removeItem(K); } catch { /* */ }
}
