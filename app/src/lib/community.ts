// Friends, the shared wine list and shared scan logs (database: supabase/community.sql).
// Runs with each sync. Everything others see is chosen here, in Settings → Friends and sharing:
//   shareWines  wines you add and barcodes you teach go into the list everyone searches (facts only)
//   friendsSee  what friends see of your tastings: nothing, stars, or stars and notes
//   shareScans  your scan log goes to the app's owner, to improve label reading
// What comes back is kept on the phone (kv), so friends' ratings show offline too.
import { myLearned, sendLearned } from "./labelMemory";
import type { Learned } from "./learned";
import type { SupabaseClient } from "@supabase/supabase-js";
import { db, getSetting, setSetting } from "./db";
import type { WineEntry } from "./matcher";
import { listScanLog, scanLog } from "./scanLog";

export type FriendsSee = "nothing" | "stars" | "notes";
export interface CommunityPrefs { shareWines: boolean; friendsSee: FriendsSee; shareScans: boolean }
export const DEFAULT_PREFS: CommunityPrefs = { shareWines: true, friendsSee: "stars", shareScans: true };
export interface Friend { user_id: string; name: string; state: "friend" | "i_asked" | "asked_me" }
export interface FriendTasting {
  friend: string; friend_name: string; wine_key: string; wine_name: string; winery: string;
  year: number; rating: number; date: string; notes: string | null;
}
interface SharedRow {
  id: string; key: string; name: string; winery: string; country: string; region: string; type: string;
  grapes: string[]; barcodes: string[]; mine: boolean | null;
}

export const getPrefs = async (): Promise<CommunityPrefs> =>
  ({ ...DEFAULT_PREFS, ...(await getSetting<Partial<CommunityPrefs>>("communityPrefs", {})) });
/** Sharing the scan log became the default on 29 Dec 2026 (nothing reached anyone before: the table
 *  didn't exist). Once per phone: turn it on, and share only the scans made from then on. */
export async function scanShareDefault() {
  if (await getSetting<boolean>("scanShareDefault", false)) return;
  await setSetting("scanShareDefault", true);
  const p = await getPrefs();
  if (!p.shareScans) await setSetting("communityPrefs", { ...p, shareScans: true });
  if (!(await getSetting("scansReportedAt", ""))) await setSetting("scansReportedAt", new Date().toISOString());
}
export async function setPrefs(p: Partial<CommunityPrefs>) {
  await setSetting("communityPrefs", { ...(await getPrefs()), ...p });
  window.dispatchEvent(new CustomEvent("cepage:prefs-changed")); // sync soon
}
/** Has the database got the community tables? false until community.sql has been run. */
export const setUp = () => getSetting<boolean | null>("communityReady", null);

const SHARED_EVERY = 3 * 3600_000; // the shared list changes slowly

/** Called by sync: with uid when signed in, null when not (then only the shared list is read). */
export async function syncCommunity(sb: SupabaseClient, uid: string | null) {
  await flushFeedback(sb).catch(() => {}); // kept until the feedback table exists
  await flushSuggestions(sb).catch(() => {}); // kept on the phone until the database takes them
  try {
    if (uid) {
      await flushConfirms(sb).catch(() => {}); // until community.sql has confirm_wine
      await scanShareDefault();
      const prefs = await getPrefs();
      await pushProfile(sb, uid, prefs);
      await pushSharedWines(sb, uid, prefs.shareWines);
      // Optional: missing until community.sql has the label_words part, and friends work without it.
      await pushLabelWords(sb, uid, prefs.shareWines).catch(() => {});
      await refreshFriends(sb);
      if (prefs.shareScans) await pushScans(sb, uid);
    }
    await pullShared(sb);
    await setSetting("communityReady", true);
  } catch (e) {
    // Most likely community.sql hasn't been run yet. The rest of the app carries on.
    const missing = /does not exist|schema cache|not find the function|PGRST20[0-9]/i.test(e instanceof Error ? e.message : String(e));
    if (missing) {
      await setSetting("communityReady", false);
      await setSetting("sharedPulledAt", Date.now()); // don't ask again at every sync
    }
    else throw e;
  }
}

const fail = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };

async function pushProfile(sb: SupabaseClient, uid: string, p: CommunityPrefs) {
  const name = (await getSetting("shareName", "")).trim().slice(0, 60);
  const row = { user_id: uid, name, share_wines: p.shareWines, friends_see: p.friendsSee, share_scans: p.shareScans };
  const sig = JSON.stringify(row);
  if ((await getSetting("profilePushed", "")) === sig) return;
  fail(await sb.from("profiles").upsert({ ...row, updated_at: new Date().toISOString() }));
  await setSetting("profilePushed", sig);
}

/** Rows for the shared list: private wines in full, list wines only for the barcodes you taught. */
export async function sharedRowsFromCellar() {
  const wines = await db.wines.toArray();
  return wines
    .filter((w) => w.source === "private" || (w.barcodes?.length ?? 0) > 0)
    .filter((w) => !w.key.startsWith("s:")) // someone else's shared wine: theirs to share
    .filter((w) => !(w.source === "private" && w.unshared)) // kept private on the add form
    .map((w) => w.source === "private"
      ? { key: w.key, name: w.name, winery: w.winery, country: w.country ?? "", region: w.region ?? "", type: w.type ?? "",
          grapes: (w.grapes ?? []).slice(0, 20), barcodes: (w.barcodes ?? []).slice(0, 20) }
      : { key: w.key, name: "", winery: "", country: "", region: "", type: "", grapes: [], barcodes: (w.barcodes ?? []).slice(0, 20) });
}

async function pushSharedWines(sb: SupabaseClient, uid: string, on: boolean) {
  const rows = on ? await sharedRowsFromCellar() : [];
  const sig = JSON.stringify(rows);
  if ((await getSetting("sharedPushed", "")) === sig) return;
  const { data, error } = await sb.from("shared_wines").select("key").eq("owner", uid);
  if (error) throw new Error(error.message);
  const keep = new Set(rows.map((r) => r.key));
  const gone = (data ?? []).map((r) => r.key as string).filter((k) => !keep.has(k));
  if (gone.length) fail(await sb.from("shared_wines").delete().eq("owner", uid).in("key", gone));
  if (rows.length) fail(await sb.from("shared_wines").upsert(rows.map((r) => ({ ...r, owner: uid, updated_at: new Date().toISOString() }))));
  await setSetting("sharedPushed", sig);
}

/** Labels you confirmed (lib/learned.ts): the newest reading of each, shared with your wines. */
async function pushLabelWords(sb: SupabaseClient, uid: string, on: boolean) {
  const rows = on ? Object.entries(await myLearned()).filter(([k]) => !k.startsWith("s:")).map(([key, r]) => ({ key, words: r[0].slice(0, 40) })) : [];
  const sig = JSON.stringify(rows);
  if ((await getSetting("labelWordsPushed", "")) === sig) return;
  const keep = new Set(rows.map((r) => r.key));
  const { data, error } = await sb.from("label_words").select("key").eq("owner", uid);
  if (error) throw new Error(error.message);
  const gone = (data ?? []).map((r) => r.key as string).filter((k) => !keep.has(k));
  if (gone.length) fail(await sb.from("label_words").delete().eq("owner", uid).in("key", gone));
  if (rows.length) fail(await sb.from("label_words").upsert(rows.map((r) => ({ ...r, owner: uid, updated_at: new Date().toISOString() }))));
  await setSetting("labelWordsPushed", sig);
}

async function pullShared(sb: SupabaseClient, force = false) {
  const at = await getSetting<number>("sharedPulledAt", 0);
  if (!force && Date.now() - at < SHARED_EVERY) return;
  const { data, error } = await sb.rpc("shared_wine_list");
  if (error) throw new Error(error.message);
  await setSetting("sharedList", (data ?? []) as SharedRow[]);
  // Labels others confirmed. Missing until community.sql has the label_words part: the rest still works.
  const lw = await sb.rpc("label_words_list");
  if (!lw.error) {
    const learned: Learned = {};
    for (const r of (lw.data ?? []) as { key: string; words: string[]; mine: boolean | null }[])
      if (!r.mine && r.words?.length) (learned[r.key] ??= []).push(r.words);
    await setSetting("sharedLearned", learned);
    await sendLearned();
  }
  await setSetting("sharedPulledAt", Date.now());
  await loadShared();
}

/** Hand the shared list (kept on the phone) to the search. Called at start-up and after each pull. */
export async function loadShared() {
  const rows = await getSetting<SharedRow[]>("sharedList", []);
  const { entries, barcodes } = sharedEntries(rows, new Set(await getSetting<string[]>("mySuggested", [])));
  const { search } = await import("./searchClient"); // here: loading it starts the search worker
  await search.setShared(entries, barcodes).catch(() => {});
}

export function sharedEntries(rows: SharedRow[], mine: Set<string> = new Set()) {
  const entries: WineEntry[] = [];
  const barcodes: Record<string, string> = {};
  for (const r of rows) {
    if (r.mine || mine.has(r.id)) continue; // your own wines are already on your phone
    for (const b of r.barcodes ?? []) barcodes[b] ??= r.id;
    if (r.id.startsWith("s:") && r.name)
      entries.push({ key: r.id, source: "xwines", origin: 3, name: r.name, winery: r.winery, country: r.country, region: r.region,
        type: r.type, grapes: r.grapes ?? [], vintages: [] });
  }
  return { entries, barcodes };
}

async function refreshFriends(sb: SupabaseClient) {
  const f = await sb.rpc("my_friends");
  if (f.error) throw new Error(f.error.message);
  await setSetting("friends", f.data as Friend[]);
  const t = await sb.rpc("friend_tastings");
  if (t.error) throw new Error(t.error.message);
  await setSetting("friendTastings", t.data as FriendTasting[]);
}

export async function pushScans(sb: SupabaseClient, uid: string) {
  // A scan is first sent while still "pending"; what the person did next (picked, added, left) comes
  // later, so a scan is sent again whenever its outcome changes.
  const since = await getSetting("scansReportedAt", "");
  const seen = await getSetting<Record<string, string> | null>("scansSentOutcome", null);
  const sent = seen ?? {};
  // Before outcomes were re-sent (null): send every finished scan once, so the old ones get theirs.
  const scans = (await scanLog()).filter((e) => e.at > since || (seen === null ? e.outcome !== "pending" : sent[e.id] !== undefined && sent[e.id] !== e.outcome));
  const fresh: { id: string; at: string; outcome?: string }[] = [
    // No photos, and not the reason text (it can mention settings); the words read, matches and choice.
    ...scans.map(({ why: _why, ...e }) => e),
    // Wine lists read: only the lines no wine matched.
    ...(await listScanLog()).filter((e) => e.at > since),
  ];
  if (!fresh.length) return;
  const rows = fresh.map((e) => ({ user_id: uid, id: e.id, data: e }));
  fail(await sb.from("scan_reports").upsert(rows));
  const keep: Record<string, string> = {};
  for (const e of await scanLog()) if (e.id in sent || scans.some((x) => x.id === e.id)) keep[e.id] = e.outcome;
  await setSetting("scansSentOutcome", keep); // only scans still in the log
  await setSetting("scansReportedAt", fresh.reduce((m, e) => (e.at > m ? e.at : m), since));
}

// Friend actions (signed in). Each refreshes the list afterwards.
export async function friendAction(sb: SupabaseClient, fn: "ask_friend" | "answer_friend" | "remove_friend", args: Record<string, unknown>) {
  const r = await sb.rpc(fn, args);
  if (r.error) throw new Error(r.error.message);
  await refreshFriends(sb);
  return r.data as string | null;
}

/** Your invite: opening it on a friend's phone asks to be friends with you. */
export function inviteLink(uid: string, name: string) {
  const base = location.href.split("#")[0];
  return `${base}#/friend?u=${encodeURIComponent(uid)}${name ? `&n=${encodeURIComponent(name.slice(0, 40))}` : ""}`;
}

// --- Reading friends' tastings (pure, tested) ---

/** Friends' tastings of one wine, newest first. */
export function friendsOn(all: FriendTasting[], wineKey: string) {
  return all.filter((t) => t.wine_key === wineKey).sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * How close each friend's taste is to yours: over the wines you both rated (at least 3), the
 * average gap in stars, as a match from 100% (same stars) to 0% (4 stars apart).
 */
export function tasteMatch(mine: { wineKey: string; rating: number }[], theirs: FriendTasting[], minCommon = 3) {
  const avgBy = <T,>(xs: T[], key: (x: T) => string, val: (x: T) => number) => {
    const m = new Map<string, number[]>();
    for (const x of xs) (m.get(key(x)) ?? m.set(key(x), []).get(key(x))!).push(val(x));
    return new Map([...m].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]));
  };
  const me = avgBy(mine, (t) => t.wineKey, (t) => t.rating);
  const byFriend = new Map<string, FriendTasting[]>();
  for (const t of theirs) (byFriend.get(t.friend) ?? byFriend.set(t.friend, []).get(t.friend)!).push(t);
  const out: { friend: string; name: string; common: number; match: number }[] = [];
  for (const [friend, ts] of byFriend) {
    const them = avgBy(ts, (t) => t.wine_key, (t) => t.rating);
    const gaps = [...them].filter(([k]) => me.has(k)).map(([k, r]) => Math.abs(r - me.get(k)!));
    if (gaps.length < minCommon) continue;
    const gap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    out.push({ friend, name: ts[0].friend_name, common: gaps.length, match: Math.round(100 * Math.max(0, 1 - gap / 4)) });
  }
  return out.sort((a, b) => b.match - a.match || b.common - a.common);
}

/** Wines friends loved (4.5 stars and up) that you haven't tasted, best first. */
export function friendsFavourites(theirs: FriendTasting[], tasted: Set<string>, limit = 5) {
  const best = new Map<string, FriendTasting>();
  for (const t of theirs) {
    if (t.rating < 4.5 || tasted.has(t.wine_key)) continue;
    const b = best.get(t.wine_key);
    if (!b || t.rating > b.rating) best.set(t.wine_key, t);
  }
  return [...best.values()].sort((a, b) => b.rating - a.rating || b.date.localeCompare(a.date)).slice(0, limit);
}

// --- Feedback (Settings → More → Feedback, and the Feedback tab on each screen) ---

export interface Feedback { message: string; screen: string; lang: string; version: string; device: string }

/** Keep it on the phone; sync sends it (now if possible). */
export async function queueFeedback(f: Feedback) {
  const q = await getSetting<Feedback[]>("feedbackQueue", []);
  await setSetting("feedbackQueue", [...q, f].slice(-20));
}

export async function flushFeedback(sb: SupabaseClient) {
  const q = await getSetting<Feedback[]>("feedbackQueue", []);
  if (!q.length) return 0;
  const { error } = await sb.from("feedback").insert(q);
  if (error) throw new Error(error.message);
  await setSetting("feedbackQueue", []);
  return q.length;
}

/** Wines suggested for everyone, waiting on the phone (offline, or before suggest_wine exists). */
export type Suggestion = { name: string; winery: string; country: string; region: string; type: string; grapes: string[] };
export async function queueSuggestion(s: Suggestion) {
  const q = await getSetting<Suggestion[]>("suggestQueue", []);
  await setSetting("suggestQueue", [...q, s].slice(-50));
}
export async function flushSuggestions(sb: SupabaseClient) {
  const q = await getSetting<Suggestion[]>("suggestQueue", []);
  if (!q.length) return;
  const mine = new Set(await getSetting<string[]>("mySuggested", []));
  const left: Suggestion[] = [];
  for (const s of q) {
    const { data, error } = await sb.rpc("suggest_wine", { p_name: s.name, p_winery: s.winery, p_country: s.country,
      p_region: s.region, p_type: s.type, p_grapes: s.grapes });
    if (error) { left.push(s); continue; } // the database isn't set up for it yet: try at the next sync
    if (typeof data === "string") mine.add(data);
  }
  await setSetting("mySuggested", [...mine]);
  await setSetting("suggestQueue", left);
  if (left.length < q.length) await setSetting("sharedPulledAt", 0); // show the new wines at the next pull
}

/** A wine from the shared list ("s:…") that you confirmed from a scan: it then reaches everyone, not only its
 *  owner's friends (community.sql). Kept on the phone until signed in and the database takes it. */
export async function queueConfirm(id: string) {
  if (!id.startsWith("s:")) return;
  const q = await getSetting<string[]>("confirmQueue", []);
  if (!q.includes(id)) await setSetting("confirmQueue", [...q, id].slice(-100));
}
export async function flushConfirms(sb: SupabaseClient) {
  const q = await getSetting<string[]>("confirmQueue", []);
  const left: string[] = [];
  for (const id of q) if ((await sb.rpc("confirm_wine", { p_id: id })).error) left.push(id);
  await setSetting("confirmQueue", left);
}
