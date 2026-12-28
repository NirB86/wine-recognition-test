// Wines friends sent you (opened from a shared link): remembered on this device, so the home screen
// can say "Dana shared … with you" until you save, open or dismiss it.
const K = "cepage-shared-in";
const DAYS = 14;

export interface Received { link: string; key: string; name: string; from: string; at: number }

export function rememberShared(r: Omit<Received, "at">) {
  try {
    const list = readShared().filter((x) => x.key !== r.key);
    localStorage.setItem(K, JSON.stringify([{ ...r, at: Date.now() }, ...list].slice(0, 10)));
  } catch { /* storage not allowed here */ }
}
export function readShared(): Received[] {
  try {
    const list = JSON.parse(localStorage.getItem(K) ?? "[]") as Received[];
    return Array.isArray(list) ? list.filter((x) => x && Date.now() - x.at < DAYS * 864e5) : [];
  } catch { return []; }
}
export function dropShared(key: string) {
  try { localStorage.setItem(K, JSON.stringify(readShared().filter((x) => x.key !== key))); } catch { /* */ }
}
