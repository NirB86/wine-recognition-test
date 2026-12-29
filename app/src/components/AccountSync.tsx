// Settings section: connect to Supabase, sign in, sync status.
import { useEffect, useState } from "react";
import { fmtDate } from "./bits";
import { configFromBuild, getConfig, onStatus, setConfig, signOut, syncNow, type SyncStatus } from "../lib/sync";
import { AccountForm } from "./AccountForm";
import { locale, tr } from "../lib/i18n";

export function AccountSync() {
  const [st, setSt] = useState<SyncStatus>({ state: "off" });
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => onStatus(setSt), []);
  useEffect(() => {
    getConfig().then((c) => {
      setUrl((u) => u || c?.url || "");
      setKey((k) => k || c?.key || "");
    });
  }, []);

  async function run(f: () => Promise<unknown>) {
    setBusy(true);
    setMsg("");
    try {
      await f();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const time = (iso?: string) => (iso ? `${fmtDate(iso)}, ${new Date(iso).toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" })}` : "");

  return (
    <section className="stack gap-12" id="account">
      <span className="eyebrow">{tr("Account and sync")}</span>

      {st.state === "off" && (
        <>
          <p className="small muted">{tr("Keep your wines in your own Supabase project, backed up and the same on every phone. Paste the project URL and the public anon key (Supabase → Project Settings → API).")}</p>
          <label className="stack gap-6">
            <span className="label">{tr("Project URL")}</span>
            <input className="input" inputMode="url" placeholder="https://xxxx.supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
          <label className="stack gap-6">
            <span className="label">{tr("Anon key")}</span>
            <input className="input" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
          </label>
          <button className="btn primary" disabled={busy || !url.trim() || !key.trim()}
            onClick={() => run(() => setConfig({ url: url.trim().replace(/\/+$/, ""), key: key.trim() }))}>{tr("Connect")}</button>
        </>
      )}

      {st.state === "signed-out" && (
        <>
          <AccountForm />
          {!configFromBuild && (
            <button className="btn link" style={{ padding: 0, alignSelf: "flex-start" }} onClick={() => run(() => setConfig(null))}>{tr("Use a different project")}</button>
          )}
        </>
      )}

      {(st.state === "ok" || st.state === "syncing" || st.state === "error" || st.state === "offline") && (
        <>
          <div className="notice stack gap-4" role="status">
            <span style={{ color: "var(--text)" }}>{tr("Signed in as")}{" "}{st.email}</span>
            <span className="small">
              {st.state === "syncing" ? tr("Syncing…") : st.state === "offline" ? tr("Offline. Changes will sync when you're back online.") : st.at ? tr("Synced {when}", { when: time(st.at) }) : tr("Not synced yet")}
            </span>
            {st.state === "error" && <span className="small" style={{ color: "var(--danger)" }}>{tr("Sync failed: {error}", { error: st.message ?? "" })}</span>}
          </div>
          <div className="row gap-10">
            <button className="btn" style={{ flex: 1 }} disabled={busy || st.state === "syncing"} onClick={() => run(syncNow)}>{tr("Sync now")}</button>
            <button className="btn" style={{ flex: 1 }} disabled={busy} onClick={() => run(signOut)}>{tr("Sign out")}</button>
          </div>
          <span className="tiny muted">{tr("Signing out keeps the wines on this device.")}</span>
        </>
      )}

      {msg && <div className="notice" role="alert">{msg}</div>}
    </section>
  );
}
