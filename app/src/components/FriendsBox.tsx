// Settings → Friends and sharing: your name, what you share, your invite link and your friends.
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getSetting, setSetting } from "../lib/db";
import { DEFAULT_PREFS, getPrefs, inviteLink, setPrefs, type CommunityPrefs, type Friend, type FriendsSee } from "../lib/community";
import { friends as friendCall, myId, onStatus, syncNow, type SyncStatus } from "../lib/sync";
import { tk, tr } from "../lib/i18n";

const SEE: [FriendsSee, string][] = [["nothing", tk("Nothing")], ["stars", tk("Stars")], ["notes", tk("Stars and notes")]];

export function FriendsBox() {
  const prefs = useLiveQuery(() => getPrefs(), []) ?? DEFAULT_PREFS;
  const list = useLiveQuery(() => db.kv.get("friends").then((r) => (r?.value as Friend[]) ?? []), []) ?? [];
  const ready = useLiveQuery(() => db.kv.get("communityReady").then((r) => r?.value as boolean | undefined), []);
  const [name, setName] = useState("");
  const [st, setSt] = useState<SyncStatus>({ state: "off" });
  const [uid, setUid] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => onStatus(setSt), []);
  useEffect(() => { getSetting("shareName", "").then(setName); }, []);
  useEffect(() => { myId().then(setUid); }, [st.state]);
  const signedIn = !!uid && st.state !== "signed-out";

  const set = (p: Partial<CommunityPrefs>) => void setPrefs(p);
  const saveName = async () => { await setSetting("shareName", name.trim().slice(0, 60)); window.dispatchEvent(new CustomEvent("cepage:prefs-changed")); };

  async function act(fn: "answer_friend" | "remove_friend", args: Record<string, unknown>) {
    setBusy(true);
    try { await friendCall(fn, args); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  async function invite() {
    if (!uid) return;
    if (!name.trim()) return setMsg(tr("Add your name first, so friends know who is asking."));
    await saveName();
    const url = inviteLink(uid, name.trim());
    const text = tr("Let's share our wines on Corkino: {url}", { url });
    try {
      if (navigator.share) await navigator.share({ title: "Corkino", text });
      else { await navigator.clipboard.writeText(url); setMsg(tr("Invite link copied.")); }
    } catch { /* closed the share sheet */ }
  }

  const asked = list.filter((f) => f.state === "asked_me");
  const mine = list.filter((f) => f.state !== "asked_me");
  const who = (f: Friend) => f.name || tr("A friend");

  return (
    <section className="stack gap-16" aria-labelledby="friends-head" id="friends" style={{ scrollMarginTop: 16 }}>
      <span className="eyebrow" id="friends-head">{tr("Friends and sharing")}</span>
      {ready === false && <div className="notice small">{tr("Friends and the shared wine list aren't set up in the database yet (supabase/community.sql).")}</div>}

      <label className="stack gap-6">
        <span className="label">{tr("Your name, as friends see it")}</span>
        <input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={saveName} placeholder={tr("e.g. Dana")} />
      </label>

      <div className="stack gap-8">
        <label className="row gap-10" style={{ alignItems: "flex-start" }}>
          <input type="checkbox" checked={prefs.shareWines} onChange={(e) => set({ shareWines: e.target.checked })} style={{ marginTop: 4 }} />
          <span className="stack gap-2"><span>{tr("Add wines I create to the shared list")}</span>
            <span className="small muted">{tr("Wines you add, barcodes you teach and the words on labels you confirm help everyone find them. Only the wine's facts, never your name, ratings or notes.")}</span></span>
        </label>
      </div>

      <div className="stack gap-8">
        <span className="label">{tr("What friends see of my tastings")}</span>
        <div className="row gap-8" role="group" aria-label={tr("What friends see of my tastings")} style={{ flexWrap: "wrap" }}>
          {SEE.map(([v, label]) => (
            <button key={v} className={`chip ${prefs.friendsSee === v ? "on" : ""}`} aria-pressed={prefs.friendsSee === v} style={{ minHeight: 44 }}
              onClick={() => set({ friendsSee: v })}>{tr(label)}</button>
          ))}
        </div>
        <p className="small muted">{tr("Only friends you accepted. Never where, with whom, or your photos.")}</p>
      </div>

      {!signedIn ? (
        <p className="small muted">{tr("To add friends, sign in under Account and sync.")}</p>
      ) : (
        <div className="stack gap-10">
          <button className="btn" onClick={invite} disabled={busy}>{tr("Invite a friend")}</button>
          {asked.length > 0 && <span className="label">{tr("Asking to be friends")}</span>}
          {asked.map((f) => (
            <div key={f.user_id} className="row gap-8" style={{ alignItems: "center" }}>
              <span className="grow"><bdi>{who(f)}</bdi></span>
              <button className="btn primary" style={{ height: 40 }} disabled={busy} onClick={() => act("answer_friend", { friend: f.user_id, yes: true })}>{tr("Accept")}</button>
              <button className="btn" style={{ height: 40 }} disabled={busy} onClick={() => act("answer_friend", { friend: f.user_id, yes: false })}>{tr("Decline")}</button>
            </div>
          ))}
          {mine.length > 0 && <span className="label">{tr("Friends")}</span>}
          {mine.map((f) => (
            <div key={f.user_id} className="row gap-8" style={{ alignItems: "center" }}>
              <span className="grow"><bdi>{who(f)}</bdi>{f.state === "i_asked" && <span className="small muted"> · {tr("waiting for them to accept")}</span>}</span>
              <button className="btn link small" disabled={busy} onClick={() => confirm(tr("Remove {name} from your friends?", { name: who(f) })) && act("remove_friend", { friend: f.user_id })}>{tr("Remove")}</button>
            </div>
          ))}
          <button className="btn link small" style={{ alignSelf: "flex-start", padding: 0 }} onClick={() => syncNow()}>{tr("Check for new friends")}</button>
        </div>
      )}

      <label className="row gap-10" style={{ alignItems: "flex-start" }}>
        <input type="checkbox" checked={prefs.shareScans} onChange={(e) => set({ shareScans: e.target.checked })} style={{ marginTop: 4 }} disabled={!signedIn} />
        <span className="stack gap-2"><span>{tr("Share my scan log to improve label reading")}</span>
          <span className="small muted">{tr("On unless you turn it off. Only the words read on labels and wine lists, and the wine you chose: no photos, notes or stars. The app's owner reads them to find wines the app misses.")}</span></span>
      </label>
      {msg && <p className="small" role="status">{msg}</p>}
      <p className="tiny muted">{tr("Synced data is kept in the app's database, which its owner can technically read.")}</p>
    </section>
  );
}
