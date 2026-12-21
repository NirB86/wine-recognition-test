// Settings section: connect to Supabase, sign in, sync status.
import { useEffect, useState } from "react";
import { fmtDate } from "./bits";
import { configFromBuild, getConfig, onStatus, setConfig, signIn, signOut, signUp, syncNow, type SyncStatus } from "../lib/sync";

export function AccountSync() {
  const [st, setSt] = useState<SyncStatus>({ state: "off" });
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

  const time = (iso?: string) => (iso ? `${fmtDate(iso)}, ${new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}` : "");

  return (
    <section className="stack gap-12">
      <span className="eyebrow">Account and sync</span>

      {st.state === "off" && (
        <>
          <p className="small muted">Keep your wines in your own Supabase project, backed up and the same on every phone. Paste the project URL and the public anon key (Supabase → Project Settings → API).</p>
          <label className="stack gap-6">
            <span className="label">Project URL</span>
            <input className="input" inputMode="url" placeholder="https://xxxx.supabase.co" value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
          <label className="stack gap-6">
            <span className="label">Anon key</span>
            <input className="input" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} />
          </label>
          <button className="btn primary" disabled={busy || !url.trim() || !key.trim()}
            onClick={() => run(() => setConfig({ url: url.trim().replace(/\/+$/, ""), key: key.trim() }))}>Connect</button>
        </>
      )}

      {st.state === "signed-out" && (
        <>
          <p className="small muted">Sign in to sync. The first time, create the account with your email and a password.</p>
          <label className="stack gap-6">
            <span className="label">Email</span>
            <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="stack gap-6">
            <span className="label">Password</span>
            <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <div className="row gap-10">
            <button className="btn primary" style={{ flex: 1 }} disabled={busy || !email || !password} onClick={() => run(() => signIn(email.trim(), password))}>Sign in</button>
            <button className="btn" style={{ flex: 1 }} disabled={busy || !email || password.length < 6}
              onClick={() => run(async () => {
                if (await signUp(email.trim(), password)) setMsg("Check your email to confirm the account, then sign in here.");
              })}>Create account</button>
          </div>
          {!configFromBuild && (
            <button className="btn link" style={{ padding: 0, alignSelf: "flex-start" }} onClick={() => run(() => setConfig(null))}>Use a different project</button>
          )}
        </>
      )}

      {(st.state === "ok" || st.state === "syncing" || st.state === "error" || st.state === "offline") && (
        <>
          <div className="notice stack gap-4" role="status">
            <span style={{ color: "var(--text)" }}>Signed in as {st.email}</span>
            <span className="small">
              {st.state === "syncing" ? "Syncing…" : st.state === "offline" ? "Offline. Changes will sync when you're back online." : st.at ? `Synced ${time(st.at)}` : "Not synced yet"}
            </span>
            {st.state === "error" && <span className="small" style={{ color: "var(--danger)" }}>Sync failed: {st.message}</span>}
          </div>
          <div className="row gap-10">
            <button className="btn" style={{ flex: 1 }} disabled={busy || st.state === "syncing"} onClick={() => run(syncNow)}>Sync now</button>
            <button className="btn" style={{ flex: 1 }} disabled={busy} onClick={() => run(signOut)}>Sign out</button>
          </div>
          <span className="tiny muted">Signing out keeps the wines on this phone.</span>
        </>
      )}

      {msg && <div className="notice" role="alert">{msg}</div>}
    </section>
  );
}
