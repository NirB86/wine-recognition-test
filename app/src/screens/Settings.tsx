// Label reading (optional Vercel passcode), account and sync, export/import, storage.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AccountSync } from "../components/AccountSync";
import { BackIcon } from "../components/Icons";
import { getSetting, setSetting, today } from "../lib/db";
import { download, exportAll, importAll } from "../lib/exportData";
import { useDataset } from "../lib/hooks";

export function Settings() {
  const nav = useNavigate();
  const ds = useDataset();
  const [passcode, setPasscode] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [saved, setSaved] = useState(false);
  const [msg, setMsg] = useState("");
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [usage, setUsage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getSetting("passcode", "").then(setPasscode);
    getSetting("aiEndpoint", "").then(setEndpoint);
    navigator.storage?.persisted?.().then(setPersisted);
    navigator.storage?.estimate?.().then((e) => e.usage && setUsage(`${(e.usage / 1e6).toFixed(1)} MB used on this device`));
  }, []);

  async function saveAi() {
    await setSetting("passcode", passcode.trim());
    await setSetting("aiEndpoint", endpoint.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="screen">
      <div className="pad top row gap-10" style={{ justifyContent: "space-between" }}>
        <h1 className="display" style={{ fontSize: 32 }}>Settings</h1>
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label="Back"><BackIcon /></button>
      </div>
      <div className="pad stack" style={{ gap: 28, paddingTop: 20, paddingBottom: 40 }}>
        <section className="stack gap-12">
          <span className="eyebrow">Label reading</span>
          <p className="small muted">Photos are read by Claude once you're signed in below, under Account and sync. Nothing to set here.</p>
          <details>
            <summary className="small muted">Using your own Vercel server instead</summary>
            <div className="stack gap-12" style={{ paddingTop: 12 }}>
              <label className="stack gap-6">
                <span className="label">Passcode (APP_PASSCODE)</span>
                <input className="input" type="password" autoComplete="off" value={passcode} onChange={(e) => setPasscode(e.target.value)} />
              </label>
              <label className="stack gap-6">
                <span className="label">Server address (leave empty for this site)</span>
                <input className="input" inputMode="url" placeholder="https://…/api/claude" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} />
              </label>
              <button className="btn primary" onClick={saveAi}>{saved ? "Saved" : "Save"}</button>
            </div>
          </details>
        </section>

        <AccountSync />

        <section className="stack gap-12">
          <span className="eyebrow">Your data</span>
          <p className="small muted">Everything is kept on this device (and in your account, if you sync). Export a file as an extra backup, or to move without an account.</p>
          <button className="btn" onClick={async () => download(await exportAll(), `wine-memory-${today()}.json`)}>Export everything</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Import a backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const r = await importAll(f);
                setMsg(`Imported ${r.wines} wines and ${r.tastings} tastings.`);
              } catch (err) {
                setMsg((err as Error).message);
              }
              e.target.value = "";
            }} />
          {msg && <div className="notice" role="status">{msg}</div>}
          {persisted === false && (
            <button className="btn link" style={{ padding: 0, alignSelf: "flex-start" }}
              onClick={async () => setPersisted((await navigator.storage?.persist?.()) ?? false)}>Ask the browser to keep this data</button>
          )}
          {persisted && <span className="small muted">The browser keeps this data permanently.</span>}
          {usage && <span className="small muted">{usage}</span>}
        </section>

        <section className="stack gap-8">
          <span className="eyebrow">About</span>
          <p className="small muted">
            Wine list: <a href="https://github.com/rogerioxavier/X-Wines" target="_blank" rel="noreferrer">X-Wines</a> ({ds.ready ? ds.count.toLocaleString("en-US") : "…"} wines).
            Regions and wineries: Wikipedia. Map: © OpenStreetMap contributors.
          </p>
        </section>
      </div>
    </div>
  );
}
