// Account and sync with Supabase. The phone stays the main copy (works offline); sync copies
// changes both ways. The newest change wins, per record. Schema: supabase/schema.sql.
//
// Push: every wine, vintage, tasting and photo whose syncAt (set by the hooks in db.ts) is newer
// than the last push, plus deleted tastings. Pull: rows the server got since the last pull.
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE } from "./syncConfig";
import { db, getSetting, markRemote, setLocalChangeListener, setSetting, SYNCED, type SyncedTable } from "./db";

import { CURRENCIES, currency, currencyAt, setCurrency, tr, type Currency } from "./i18n";
import { flushFeedback, flushSuggestions, friendAction, queueFeedback, syncCommunity, type Feedback } from "./community";
export interface SyncConfig {
  url: string;
  key: string;
}
export interface SyncStatus {
  state: "off" | "signed-out" | "syncing" | "ok" | "error" | "offline";
  email?: string;
  at?: string; // last successful sync
  message?: string;
}

const ENV: SyncConfig | null =
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
    ? { url: import.meta.env.VITE_SUPABASE_URL, key: import.meta.env.VITE_SUPABASE_ANON_KEY }
    : SUPABASE.url && SUPABASE.publishableKey
      ? { url: SUPABASE.url, key: SUPABASE.publishableKey }
      : null;
export const configFromBuild = !!ENV;

const PAGE = 500;
const OVERLAP_MS = 5 * 60_000; // re-read a few minutes back: a slow write can land just behind the cursor

let client: SupabaseClient | null = null;
let clientFor = "";
let status: SyncStatus = { state: "off" };
const listeners = new Set<(s: SyncStatus) => void>();

function setStatus(s: Partial<SyncStatus>, replace = false) {
  status = replace ? (s as SyncStatus) : { ...status, ...s };
  listeners.forEach((f) => f(status));
}
export function onStatus(f: (s: SyncStatus) => void) {
  listeners.add(f);
  f(status);
  return () => void listeners.delete(f);
}

export async function getConfig(): Promise<SyncConfig | null> {
  return ENV ?? (await getSetting<SyncConfig | null>("supabase", null));
}

/** Save the project address and public key (when not set at build time). */
export async function setConfig(c: SyncConfig | null) {
  await setSetting("supabase", c);
  client = null;
  clientFor = "";
  await startSync();
}

async function getClient(): Promise<SupabaseClient | null> {
  const c = await getConfig();
  if (!c?.url || !c.key) return null;
  const id = `${c.url}|${c.key}`;
  if (!client || clientFor !== id) {
    client = createClient(c.url, c.key, {
      // Passwords only: tokens in the address would clash with the app's # routes.
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "wine-memory-auth" },
    });
    clientFor = id;
  }
  return client;
}

async function session(): Promise<{ sb: SupabaseClient; s: Session } | null> {
  const sb = await getClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session ? { sb, s: data.session } : null;
}

/** Where the Supabase function "claude" is, with the signed-in user's token; null when not signed in. */
export async function functionAccess(name: string): Promise<{ url: string; key: string; token: string } | null> {
  const c = await getConfig();
  const ss = c && (await session());
  return ss ? { url: `${c.url.replace(/\/+$/, "")}/functions/v1/${name}`, key: c.key, token: ss.s.access_token } : null;
}

export async function signIn(email: string, password: string) {
  const sb = await getClient();
  if (!sb) throw new Error(tr("Sync isn't set up."));
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
  await syncNow();
}

/** Returns true when the account still needs its email confirmed. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const sb = await getClient();
  if (!sb) throw new Error(tr("Sync isn't set up."));
  // The email's link brings them back to this app (when the project allows this address; else its Site URL).
  const back = typeof location !== "undefined" && /^https:/.test(location.origin) ? location.origin + location.pathname : undefined;
  const { data, error } = await sb.auth.signUp({ email, password, options: back ? { emailRedirectTo: back } : undefined });
  if (error) throw new Error(error.message);
  if (!data.session) return true;
  await syncNow();
  return false;
}

/** Sign out. The wines stay on this phone. */
/** Email a link to set a new password. */
export async function resetPassword(email: string) {
  const sb = await getClient();
  if (!sb) throw new Error(tr("Sync isn't set up."));
  const back = /^https:/.test(location.origin) ? location.origin + location.pathname : undefined;
  const { error } = await sb.auth.resetPasswordForEmail(email, back ? { redirectTo: back } : undefined);
  if (error) throw new Error(error.message);
}

export async function signOut() {
  const sb = await getClient();
  await sb?.auth.signOut();
  setStatus({ state: "signed-out" }, true);
}

// ---- the sync itself ----

type Row = { kind: SyncedTable; id: string; data: Record<string, unknown> | null; deleted: boolean; updated_at: string; synced_at?: string };
const keyField: Record<SyncedTable, string> = { wines: "key", vintages: "id", tastings: "id", photos: "id" };
const photoPath = (uid: string, id: string) => `${uid}/${id}.jpg`;

async function push(sb: SupabaseClient, uid: string) {
  const cursorKey = `sync:${uid}:pushed`;
  const since = await getSetting<string>(cursorKey, "");
  // Anything changed from now on is picked up next time (a record may go up twice; that's harmless).
  const started = new Date().toISOString();
  const rows: Row[] = [];

  for (const kind of SYNCED) {
    const t = db.table(kind);
    const changed: Record<string, unknown>[] = since ? await t.where("syncAt").above(since).toArray() : await t.toArray();
    for (const r of changed) {
      const at = (r.syncAt as string) ?? started;
      const id = String(r[keyField[kind]]);
      if (kind === "photos") {
        const blob = r.blob as Blob;
        const { error } = await sb.storage.from("photos").upload(photoPath(uid, id), blob, { upsert: true, contentType: blob.type || "image/jpeg" });
        if (error) throw new Error(`Photo upload: ${error.message}`);
        rows.push({ kind, id, data: { id, createdAt: r.createdAt }, deleted: false, updated_at: at });
      } else {
        const { syncAt: _drop, ...data } = r;
        rows.push({ kind, id, data, deleted: false, updated_at: at });
      }
    }
  }
  const tomb = await db.kv.where("key").startsWith("deleted:").toArray();
  for (const d of tomb) {
    const [kind, id] = d.key.slice(8).split("|");
    rows.push({ kind: kind as SyncedTable, id, data: null, deleted: true, updated_at: d.value as string });
  }

  for (let i = 0; i < rows.length; i += PAGE) {
    const { error } = await sb.rpc("push_records", { rows: rows.slice(i, i + PAGE) });
    if (error) throw new Error(error.message);
  }
  if (tomb.length) await db.kv.bulkDelete(tomb.map((d) => d.key));
  await setSetting(cursorKey, started);
  return rows.length;
}

async function pull(sb: SupabaseClient, uid: string) {
  const cursorKey = `sync:${uid}:pulled`;
  const cursor = await getSetting<string>(cursorKey, "");
  const from = cursor ? new Date(Date.parse(cursor) - OVERLAP_MS).toISOString() : "1970-01-01T00:00:00Z";
  let newest = cursor;
  let applied = 0;
  for (let page = 0; ; page++) {
    const { data, error } = await sb.from("records").select("kind,id,data,deleted,updated_at,synced_at")
      .gt("synced_at", from).order("synced_at").order("kind").order("id").range(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as Row[];
    for (const r of rows) {
      if (await apply(sb, uid, r)) applied++;
      if (r.synced_at! > newest) newest = r.synced_at!;
    }
    if (rows.length < PAGE) break;
  }
  if (newest !== cursor) await setSetting(cursorKey, newest);
  return applied;
}

/** Apply one row from the account unless this phone has a newer change. */
async function apply(sb: SupabaseClient, uid: string, r: Row): Promise<boolean> {
  if (!SYNCED.includes(r.kind)) return false;
  const t = db.table(r.kind);
  const local = (await t.get(r.id)) as { syncAt?: string } | undefined;
  const tomb = await db.kv.get(`deleted:${r.kind}|${r.id}`);
  const localAt = local?.syncAt ?? (tomb?.value as string | undefined) ?? "";
  if (localAt >= r.updated_at) return false;

  let record: Record<string, unknown> | null = null;
  if (!r.deleted && r.data) {
    if (r.kind === "photos") {
      const { data: blob, error } = await sb.storage.from("photos").download(photoPath(uid, r.id));
      if (error || !blob) return false; // try again on the next full pull
      record = { id: r.id, createdAt: r.data.createdAt, blob };
    } else record = r.data;
    record.syncAt = r.updated_at;
  }
  await db.transaction("rw", t, db.kv, async (tx) => {
    markRemote(tx);
    if (record) await t.put(record);
    else await t.delete(r.id);
    if (tomb) await db.kv.delete(tomb.key);
  });
  return true;
}

let running: Promise<void> | null = null;
let again = false;

/** Push then pull. Safe to call often: overlapping calls are merged. */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function syncOnce() {
  const sb = await getClient();
  if (!sb) return setStatus({ state: "off" }, true);
  const ses = await session();
  if (!ses) {
    // Signed out: the shared wine list is still read (it's open to everyone using the app).
    if (navigator.onLine) await syncCommunity(sb, null).catch(() => {});
    return setStatus({ state: "signed-out" }, true);
  }
  if (!navigator.onLine) return setStatus({ state: "offline", email: ses.s.user.email });
  setStatus({ state: "syncing", email: ses.s.user.email, message: undefined });
  try {
    const uid = ses.s.user.id;
    await push(sb, uid);
    await pull(sb, uid);
    await syncPrefs(sb).catch(() => {}); // a preference must never fail the wines' sync
    await syncCommunity(sb, uid).catch(() => {}); // nor friends or the shared list
    setStatus({ state: "ok", at: new Date().toISOString() });
  } catch (e) {
    setStatus({ state: "error", message: e instanceof Error ? e.message : String(e) });
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
function soon(ms = 3000) {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), ms);
}

let started = false;
/** Called once at start-up: sync now, after local changes, when back online or reopened. */
// ---- links from our emails (confirm the account, set a new password) ----
// They come back as #access_token=…&type=… (or #error_description=…), which the app's own # routes would
// take for a page. Read them before the app starts, put the address back to Home, and sign in with them.
interface EmailLink { access?: string; refresh?: string; type?: string; error?: string }
const emailLink: EmailLink | null = (() => {
  if (typeof location === "undefined") return null;
  const h = location.hash.slice(1);
  if (!/(^|&)(access_token|error_description)=/.test(h)) return null;
  const p = new URLSearchParams(h);
  history.replaceState(null, "", location.pathname + location.search + "#/");
  return { access: p.get("access_token") ?? undefined, refresh: p.get("refresh_token") ?? undefined, type: p.get("type") ?? undefined, error: p.get("error_description") ?? undefined };
})();
export type LinkResult = { kind: "recovery" | "signed-in" | "error"; message?: string };
let linkResult: LinkResult | null = null;
/** What an email link did when the app opened (once), for a note or the new-password form. */
export const takeLinkResult = () => { const r = linkResult; linkResult = null; return r; };
async function applyEmailLink() {
  if (!emailLink) return;
  const sb = await getClient();
  if (emailLink.error) linkResult = { kind: "error", message: emailLink.error.replace(/\+/g, " ") };
  else if (sb && emailLink.access && emailLink.refresh) {
    const { error } = await sb.auth.setSession({ access_token: emailLink.access, refresh_token: emailLink.refresh });
    linkResult = error ? { kind: "error", message: error.message } : { kind: emailLink.type === "recovery" ? "recovery" : "signed-in" };
  }
  if (linkResult) dispatchEvent(new CustomEvent("cepage:email-link"));
}

/** After a password-reset link: save the new password. */
export async function setNewPassword(password: string) {
  const sb = await getClient();
  if (!sb) throw new Error(tr("Sync isn't set up."));
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}

export async function startSync() {
  await applyEmailLink().catch(() => {});
  if (!started) {
    started = true;
    setLocalChangeListener(() => soon());
    window.addEventListener("cepage:prefs-changed", () => soon(500));
    window.addEventListener("online", () => soon(500));
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && soon(500));
    setInterval(() => document.visibilityState === "visible" && soon(0), 5 * 60_000);
  }
  await syncNow();
}

// Preferences that follow the account (now: the currency). They live in the account's own profile
// data (Supabase Auth user_metadata.prefs), so no table is needed. The newer choice wins; a currency
// only guessed from the language never overrides one chosen on another device.
export interface PrefStamp { value: string; at: string }

export function mergePref(local: PrefStamp | null, remote: PrefStamp | null): "push" | "pull" | "none" {
  if (!local && !remote) return "none";
  if (!remote) return "push";
  if (!local) return "pull";
  if (local.value === remote.value) return "none";
  return local.at > remote.at ? "push" : "pull";
}

export async function syncPrefs(sb: Pick<SupabaseClient, "auth">) {
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return;
  const prefs = (data.user.user_metadata?.prefs ?? {}) as { currency?: PrefStamp };
  const at = currencyAt();
  const local = at ? { value: currency(), at } : null;
  const remote = prefs.currency && (CURRENCIES as readonly string[]).includes(prefs.currency.value) ? prefs.currency : null;
  const step = mergePref(local, remote);
  if (step === "push") await sb.auth.updateUser({ data: { prefs: { ...prefs, currency: local } } });
  else if (step === "pull") setCurrency(remote!.value as Currency, remote!.at, true);
}

/** A friend request, answer or removal (Settings, the invite screen). Needs an account. */
export async function friends(fn: "ask_friend" | "answer_friend" | "remove_friend", args: Record<string, unknown>) {
  const ses = await session();
  if (!ses) throw new Error(tr("Sign in first, under Settings → Account and sync."));
  return friendAction(ses.sb, fn, args);
}
/** Your account id, for your invite link; null when signed out. */
export async function myId(): Promise<string | null> {
  return (await session())?.s.user.id ?? null;
}

/** Send waiting wine suggestions now, if the app can reach the database. */
export async function sendSuggestions() {
  const sb = await getClient();
  if (!sb || !navigator.onLine) return;
  await flushSuggestions(sb);
}

/** Send feedback now if the app can reach the account's database; else it waits on the phone. */
export async function sendFeedback(f: Feedback): Promise<"sent" | "queued"> {
  await queueFeedback(f);
  const sb = await getClient();
  if (!sb || !navigator.onLine) return "queued";
  try { await flushFeedback(sb); return "sent"; } catch { return "queued"; }
}
