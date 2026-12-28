// Bottle reminders on the phone, even with the app closed: Web Push through the Supabase function
// "bottle-reminders" (supabase/functions/bottle-reminders, supabase/push.sql). The app works out what
// to remind and when, from the drinking windows of the bottles in the cellar, and stores that with the
// phone's push address; the function sends what is due, once a day. Off until asked for, per phone.
import { getConfig } from "./sync";
import { windowFor, type WindowInput } from "./drinkWindow";
import { tr } from "./i18n";
import { vintageLabel } from "./types";

export interface Reminder { id: string; date: string; body: string }
export interface Reminders { title: string; many: string; items: Reminder[] }

const ON = "cepage-push";
const LAST = "cepage-push-last";
const KEY = "cepage-push-key";

/**
 * What to remind and when: each bottle you keep, on 10 January of the last year of its best years
 * (when "Time to open" starts showing it), or when its "Later" ends. The nearest 25.
 */
export function buildReminders(
  wines: Map<string, WindowInput & { winery?: string }>,
  vintages: { wineKey: string; year: number; bottles?: number; drinkFrom?: number; drinkTo?: number }[],
  snoozed: Record<string, string> = {},
): Reminder[] {
  const out: Reminder[] = [];
  for (const v of vintages) {
    const w = wines.get(v.wineKey);
    if (!w || (v.bottles ?? 0) <= 0) continue;
    const win = windowFor(w, v);
    if (!win?.to) continue;
    let date = `${win.to - 1}-01-10`;
    let id = `${v.wineKey}|${v.year}|${win.to}`;
    const later = snoozed[`${v.wineKey}|${v.year}`];
    if (later && later > date) { date = later; id += `|${later}`; }
    out.push({ id, date, body: [w.winery, w.name, vintageLabel(v.year)].filter(Boolean).join(" ") });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 25);
}

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";
}
export const pushOn = () => { try { return localStorage.getItem(ON) === "1"; } catch { return false; } };

async function fnUrl(): Promise<{ url: string; key: string } | null> {
  const c = await getConfig();
  return c ? { url: `${c.url.replace(/\/+$/, "")}/functions/v1/bottle-reminders`, key: c.key } : null;
}

/** The key to subscribe with; null while the function isn't deployed (reminders are then not offered). */
export async function pushKey(): Promise<string | null> {
  try { const k = localStorage.getItem(KEY); if (k) return k; } catch { /* private mode */ }
  const f = await fnUrl();
  if (!f) return null;
  try {
    const res = await fetch(f.url, { headers: { apikey: f.key } });
    if (!res.ok) return null;
    const k = (await res.json())?.publicKey;
    if (typeof k !== "string" || k.length < 80) return null;
    try { localStorage.setItem(KEY, k); } catch { /* private mode */ }
    return k;
  } catch { return null; }
}

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const text = (b: ArrayBuffer | null) => (b ? btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "");

async function rpc(name: "save_push" | "delete_push", args: Record<string, unknown>): Promise<boolean> {
  const c = await getConfig();
  if (!c) return false;
  const res = await fetch(`${c.url.replace(/\/+$/, "")}/rest/v1/rpc/${name}`, {
    method: "POST", headers: { apikey: c.key, authorization: `Bearer ${c.key}`, "content-type": "application/json" }, body: JSON.stringify(args),
  }).catch(() => null);
  return !!res?.ok;
}

/** Ask the phone for notifications and subscribe. "denied": the phone said no; "failed": try later. */
export async function enablePush(items: Reminder[]): Promise<"on" | "denied" | "failed"> {
  if (!pushSupported()) return "failed";
  const key = await pushKey();
  if (!key) return "failed";
  const perm = await Notification.requestPermission().catch(() => "denied" as NotificationPermission);
  if (perm !== "granted") return "denied";
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }));
    localStorage.setItem(ON, "1");
    localStorage.removeItem(LAST);
    return (await savePush(items, sub)) ? "on" : "failed";
  } catch { return "failed"; }
}

export async function disablePush(): Promise<void> {
  try { localStorage.removeItem(ON); localStorage.removeItem(LAST); } catch { /* private mode */ }
  const reg = await navigator.serviceWorker?.ready.catch(() => null);
  const sub = await reg?.pushManager.getSubscription().catch(() => null);
  if (!sub) return;
  await rpc("delete_push", { p_endpoint: sub.endpoint });
  await sub.unsubscribe().catch(() => {});
}

/** Store the reminders with this phone's address, when they changed since the last time. */
export async function savePush(items: Reminder[], sub?: PushSubscription | null): Promise<boolean> {
  if (!pushOn() || !pushSupported()) return false;
  const s = sub ?? (await (await navigator.serviceWorker.ready).pushManager.getSubscription().catch(() => null));
  if (!s) { try { localStorage.removeItem(ON); } catch { /* private mode */ } return false; } // the phone dropped it
  const reminders: Reminders = { title: tr("Time to open"), many: tr("{n} bottles to open"), items };
  const stamp = JSON.stringify([s.endpoint, reminders]);
  try { if (localStorage.getItem(LAST) === stamp) return true; } catch { /* private mode */ }
  const ok = await rpc("save_push", { p_endpoint: s.endpoint, p_p256dh: text(s.getKey("p256dh")), p_auth: text(s.getKey("auth")), p_reminders: reminders });
  if (ok) try { localStorage.setItem(LAST, stamp); } catch { /* private mode */ }
  return ok;
}
