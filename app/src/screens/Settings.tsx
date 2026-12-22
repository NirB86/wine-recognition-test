// Label reading (optional Vercel passcode), account and sync, export/import, storage.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AccountSync } from "../components/AccountSync";
import { ScanLogBox } from "../components/ScanLogBox";
import { BackIcon } from "../components/Icons";
import { getSetting, setSetting, today } from "../lib/db";
import { download, exportAll, importAll } from "../lib/exportData";
import { syncNow } from "../lib/sync";
import { applyTextSize, getTextSize, TEXT_SIZES, type TextSize } from "../lib/textSize";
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
  // When the clipboard can't be used (some previews block it), the export is shown to copy by hand.
  const [manual, setManual] = useState<"copy" | "paste" | null>(null);
  const [text, setText] = useState("");
  const [size, setSize] = useState<TextSize>(getTextSize);
  const [expert, setExpert] = useState(false);
  useEffect(() => { getSetting("expertTasting", false).then(setExpert); }, []);

  async function bringIn(from: Blob | string) {
    try {
      const r = await importAll(from);
      setMsg(`Imported ${r.wines} ${r.wines === 1 ? "wine" : "wines"} and ${r.tastings} ${r.tastings === 1 ? "tasting" : "tastings"}.`);
      setManual(null);
      setText("");
      void syncNow().catch(() => {});
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  async function copyAll() {
    const t = await (await exportAll()).text();
    try {
      await navigator.clipboard.writeText(t);
      setMsg("Copied. Now open Cépage where you want the wines, go to Settings and tap “Paste a backup”.");
      setManual(null);
    } catch {
      setText(t);
      setManual("copy");
      setMsg("");
    }
  }

  async function pasteAll() {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) throw new Error("empty");
      await bringIn(t);
    } catch {
      setText("");
      setManual("paste");
      setMsg("");
    }
  }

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
        <AccountSync />

        <section className="stack gap-12">
          <span className="eyebrow">Your data</span>
          <p className="small muted">Everything is kept on this device (and in your account, if you sync). To move your wines to another copy of Cépage, copy them here and paste them there. Photos come along.</p>
          <div className="row gap-8" style={{ flexWrap: "wrap" }}>
            <button className="btn" onClick={copyAll}>Copy everything</button>
            <button className="btn" onClick={pasteAll}>Paste a backup</button>
          </div>
          {manual === "copy" && (
            <div className="stack gap-8">
              <span className="small">Copying isn't allowed here. Tap in the box, Select All, then Copy.</span>
              <textarea aria-label="Your export" readOnly value={text} rows={5} style={{ width: "100%", fontSize: 12 }}
                onFocus={(e) => e.currentTarget.select()} />
            </div>
          )}
          {manual === "paste" && (
            <div className="stack gap-8">
              <span className="small">Press and hold in the box, tap Paste, then Import.</span>
              <textarea aria-label="Paste your export here" value={text} rows={5} style={{ width: "100%", fontSize: 12 }}
                onChange={(e) => setText(e.target.value)} />
              <button className="btn primary" disabled={!text.trim()} onClick={() => bringIn(text)}>Import</button>
            </div>
          )}
          <div className="row gap-8" style={{ flexWrap: "wrap" }}>
            <button className="btn link small" onClick={async () => download(await exportAll(), `cepage-${today()}.json`)}>Save as a file</button>
            <button className="btn link small" onClick={() => fileRef.current?.click()}>Open a file</button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              await bringIn(f);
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

        <ScanLogBox />

        <section className="stack gap-12">
          <span className="eyebrow">Tastings</span>
          <div className="row gap-8" role="group" aria-label="Tasting form">
            {([[false, "Quick"], [true, "Expert"]] as const).map(([v, label]) => (
              <button key={label} className={`chip ${expert === v ? "on" : ""}`} aria-pressed={expert === v} style={{ minHeight: 44 }}
                onClick={() => { setExpert(v); void setSetting("expertTasting", v); }}>{label}</button>
            ))}
          </div>
          <p className="small muted">{expert
            ? "Every tasting opens with the expert part: stars to the half, what came through, aromas, colour, palate and finish."
            : "Four quick questions. The expert part (aromas, palate, finish…) stays one tap away on each tasting."}</p>
        </section>

        <section className="stack gap-12">
          <span className="eyebrow">Text size</span>
          <div className="row gap-8" role="group" aria-label="Text size">
            {TEXT_SIZES.map(([k, label]) => (
              <button key={k} className={`chip ${size === k ? "on" : ""}`} aria-pressed={size === k} style={{ minHeight: 44, fontSize: k === "normal" ? 12 : k === "large" ? 14 : 16 }}
                onClick={() => { setSize(k); applyTextSize(k); }}>{label}</button>
            ))}
          </div>
        </section>

        <section className="stack gap-12">
          <span className="eyebrow">Advanced: label reading</span>
          <p className="small muted">Labels are read on this phone. If Claude is turned on for this site, it reads them once you're signed in. Nothing to set here.</p>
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
