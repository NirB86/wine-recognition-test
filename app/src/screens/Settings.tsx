// Settings: account, preferences, backup; scan log, own Claude server and storage folded under "For testing".
import { FriendsBox } from "../components/FriendsBox";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AccountSync } from "../components/AccountSync";
import { ScanLogBox } from "../components/ScanLogBox";
import { openGuide } from "../components/Welcome";
import { claudeOn } from "../lib/ai";
import { BackIcon } from "../components/Icons";
import { getSetting, setSetting } from "../lib/db";
import { exportAll, importAll } from "../lib/exportData";
import { turnOnReminders, useReminders } from "../components/DueCard";
import { saveBackup } from "../components/BackupNudge";
import { disablePush, pushSupported } from "../lib/push";
import { syncNow } from "../lib/sync";
import { applyTextSize, getTextSize, TEXT_SIZES, type TextSize } from "../lib/textSize";
import { useDataset } from "../lib/hooks";
import { setExtras, useExtras } from "../lib/extras";
import { CURRENCIES, LANGS, currency, currencySign, currentLang, locale, plural, setCurrency, setLang, tr, tk } from "../lib/i18n";

export function Settings() {
  const nav = useNavigate();
  const extras = useExtras();
  const { hash } = useLocation();
  // More → "Friends and sharing" opens Settings at that section.
  useEffect(() => {
    if (!hash) return;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" }), 250);
    return () => clearTimeout(t);
  }, [hash]);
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
  const [cur, setCur] = useState(currency);
  useEffect(() => {
    const f = () => setCur(currency());
    addEventListener("cepage:prefs-from-account", f);
    return () => removeEventListener("cepage:prefs-from-account", f);
  }, []);
  const [expert, setExpert] = useState(false);
  useEffect(() => { getSetting("expertTasting", false).then(setExpert); }, []);

  async function bringIn(from: Blob | string) {
    try {
      const r = await importAll(from);
      setMsg(tr("Imported {wines} and {tastings}.", { wines: plural(r.wines, "1 wine", "{n} wines"), tastings: plural(r.tastings, "1 tasting", "{n} tastings") }));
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
      setMsg(tr("Copied. Now open Cépage where you want the wines, go to Settings → Backup → Copy and paste, and tap “Paste a backup”."));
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
    // Ask once, quietly, for the browser to keep the data (no button: browsers decide on their own).
    navigator.storage?.persisted?.().then(async (p) => setPersisted(p || ((await navigator.storage?.persist?.()) ?? false)));
    navigator.storage?.estimate?.().then((e) => e.usage && setUsage(tr("{mb} MB used on this device", { mb: (e.usage / 1e6).toLocaleString(locale(), { maximumFractionDigits: 1 }) })));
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
        <h1 className="display" style={{ fontSize: 32 }}>{tr("Settings")}</h1>
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
      </div>
      <div className="pad stack" style={{ gap: 10, paddingTop: 16, paddingBottom: 40 }}>
        <Sec id="account" title={tk("Account and sync")} hint={tk("Sign in to keep your wines on every phone")}><AccountSync /></Sec>
        <Sec id="friends" title={tk("Friends and sharing")} hint={tk("Invite friends, see their ratings")}><FriendsBox /></Sec>

        <Sec id="prefs" title={tk("Language and display")} hint={tk("Language, text size, currency, tasting form")}>
        <section className="stack gap-16" aria-label={tr("Preferences")}>
          <div className="stack gap-8">
            <span className="label">{tr("Language")}</span>
            <div className="row gap-8" role="group" aria-label={tr("Language")} style={{ flexWrap: "wrap" }}>
              {LANGS.map((l) => (
                <button key={l.v} className={`chip ${currentLang() === l.v ? "on" : ""}`} aria-pressed={currentLang() === l.v} style={{ minHeight: 44, fontSize: 13, letterSpacing: "0.04em", textTransform: "none" }}
                  lang={l.v} onClick={() => currentLang() !== l.v && setLang(l.v)}>{l.label}</button>
              ))}
            </div>
          </div>
          <div className="stack gap-8">
            <span className="label">{tr("Tasting form")}</span>
            <div className="row gap-8" role="group" aria-label={tr("Tasting form")}>
              {([[false, tk("Quick")], [true, tk("Expert")]] as const).map(([v, label]) => (
                <button key={label} className={`chip ${expert === v ? "on" : ""}`} aria-pressed={expert === v} style={{ minHeight: 44 }}
                  onClick={() => { setExpert(v); void setSetting("expertTasting", v); }}>{tr(label)}</button>
              ))}
            </div>
            <p className="small muted">{expert
              ? tr("Every tasting opens with the expert part: stars to the half, what came through, aromas, colour, palate and finish.")
              : tr("Four quick questions. The expert part (aromas, palate, finish…) stays one tap away on each tasting.")}</p>
          </div>
          <div className="stack gap-8">
            <span className="label">{tr("Currency")}</span>
            <div className="row gap-8" role="group" aria-label={tr("Currency")} style={{ flexWrap: "wrap" }}>
              {CURRENCIES.map((c) => (
                <button key={c} className={`chip ${cur === c ? "on" : ""}`} aria-pressed={cur === c} style={{ minHeight: 44, fontSize: 15, textTransform: "none" }}
                  aria-label={c} onClick={() => { setCurrency(c); setCur(c); }}>{currencySign(c)}</button>
              ))}
            </div>
          </div>
          <div className="stack gap-8">
            <span className="label">{tr("Text size")}</span>
            <div className="row gap-8" role="group" aria-label={tr("Text size")}>
              {TEXT_SIZES.map(([k, label]) => (
                <button key={k} className={`chip ${size === k ? "on" : ""}`} aria-pressed={size === k} style={{ minHeight: 44, fontSize: k === "normal" ? 12 : k === "large" ? 14 : 16 }}
                  onClick={() => { setSize(k); applyTextSize(k); }}>{tr(label)}</button>
              ))}
            </div>
          </div>
          <label className="row gap-12" style={{ alignItems: "flex-start", cursor: "pointer" }}>
            <input type="checkbox" checked={extras} onChange={(e) => setExtras(e.target.checked)} style={{ width: 22, height: 22, marginTop: 2, accentColor: "var(--gold)" }} />
            <span className="stack gap-2">
              <span style={{ fontWeight: 600 }}>{tr("Extra features")}</span>
              <span className="tiny muted">{tr("Price, shop and when to drink for your bottles, and merging two copies of a wine.")}</span>
            </span>
          </label>
        </section>
        </Sec>

        <ReminderSetting />

        <Sec id="backup" title={tk("Backup")} hint={tk("Save or restore a file of your wines")}>
        <section className="stack gap-12" aria-label={tr("Backup")}>
          <p className="small muted">{tr("Your wines, tastings and photos, in one file. Signed in, they are backed up for you; a file is for keeping a copy yourself or moving to a phone without signing in.")}</p>
          <div className="row gap-8" style={{ flexWrap: "wrap" }}>
            <button className="btn primary" onClick={saveBackup}>{tr("Save a backup")}</button>
            <button className="btn" onClick={() => fileRef.current?.click()}>{tr("Restore a backup")}</button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              await bringIn(f);
              e.target.value = "";
            }} />
          <details>
            <summary className="small muted">{tr("Can't save files? Copy and paste instead")}</summary>
            <div className="stack gap-8" style={{ paddingTop: 12 }}>
              <div className="row gap-8" style={{ flexWrap: "wrap" }}>
                <button className="btn" onClick={copyAll}>{tr("Copy everything")}</button>
                <button className="btn" onClick={pasteAll}>{tr("Paste a backup")}</button>
              </div>
              {manual === "copy" && (
                <div className="stack gap-8">
                  <span className="small">{tr("Copying isn't allowed here. Tap in the box, Select All, then Copy.")}</span>
                  <textarea aria-label={tr("Your export")} readOnly value={text} rows={5} style={{ width: "100%", fontSize: 12 }}
                    onFocus={(e) => e.currentTarget.select()} />
                </div>
              )}
              {manual === "paste" && (
                <div className="stack gap-8">
                  <span className="small">{tr("Press and hold in the box, tap Paste, then Import.")}</span>
                  <textarea aria-label={tr("Paste your export here")} value={text} rows={5} style={{ width: "100%", fontSize: 12 }}
                    onChange={(e) => setText(e.target.value)} />
                  <button className="btn primary" disabled={!text.trim()} onClick={() => bringIn(text)}>{tr("Import")}</button>
                </div>
              )}
            </div>
          </details>
          {msg && <div className="notice" role="status">{msg}</div>}
        </section>
        </Sec>

        <Sec id="about" title={tk("About")} hint={tk("Welcome guide, where the wine list comes from")}>
        <details className="stack gap-12">
          <summary className="eyebrow" style={{ cursor: "pointer" }}>{tr("For testing")}</summary>
          <div className="stack" style={{ gap: 28, paddingTop: 16 }}>
            <ScanLogBox />
            <section className="stack gap-12">
              <span className="label">{tr("Label reading")}</span>
              <p className="small muted">{claudeOn
                ? tr("Labels are read on this device. If Claude is turned on for this site, it reads them once you're signed in. The fields below are only for your own Vercel server.")
                : tr("Labels are read on this device, for free. The fields below are only for your own Vercel server with Claude.")}</p>
              <label className="stack gap-6">
                <span className="label">{tr("Passcode (APP_PASSCODE)")}</span>
                <input className="input" type="password" autoComplete="off" value={passcode} onChange={(e) => setPasscode(e.target.value)} />
              </label>
              <label className="stack gap-6">
                <span className="label">{tr("Server address (leave empty for this site)")}</span>
                <input className="input" inputMode="url" placeholder="https://…/api/claude" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} />
              </label>
              <button className="btn" style={{ alignSelf: "flex-start" }} onClick={saveAi}>{saved ? tr("Saved") : tr("Save")}</button>
            </section>
            <section className="stack gap-6">
              <span className="label">{tr("Storage")}</span>
              {usage && <span className="small muted">{usage}</span>}
              <span className="small muted">{persisted ? tr("The browser keeps this data permanently.") : tr("The browser may clear this data if the device runs out of space: sign in, or save a backup.")}</span>
            </section>
          </div>
        </details>

        <section className="stack gap-8">
          <button className="btn link small" style={{ padding: 0, alignSelf: "flex-start" }} onClick={openGuide}>{tr("Show the welcome guide again")}</button>
          <p className="small muted">{tr("Wine list:")}{" "}{ds.ready ? plural(ds.count, "1 wine", "{n} wines") : "…"}, {tr("from")}{" "}<a href="https://github.com/rogerioxavier/X-Wines" target="_blank" rel="noreferrer">X-Wines</a> (de Azambuja et al., 2023),{" "}
            <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a> (ODbL).{" "}{tr("Regions and wineries: Wikipedia. Map: © OpenStreetMap contributors.")}</p>
        </section>
        </Sec>
      </div>
    </div>
  );
}

/** Bottle reminders on this phone: on or off, or why they can't be (not on the Home Screen, not set up). */
function ReminderSetting() {
  const rem = useReminders();
  const [note, setNote] = useState("");
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  if (!rem.offer && !(ios && !pushSupported())) return null; // not set up on the server yet: nothing to offer
  return (
    <Sec id="reminders" title={tk("Bottle reminders")} hint={rem.on ? tk("On") : tk("A notification when a bottle should be opened")}>
    <section className="stack gap-12" aria-label={tr("Bottle reminders")}>
      {!pushSupported() ? (
        <p className="small muted">{tr("On iPhone, reminders work in the app added to your Home Screen: Share, then Add to Home Screen.")}</p>
      ) : (
        <label className="row gap-12" style={{ alignItems: "flex-start", cursor: "pointer" }}>
          <input type="checkbox" checked={rem.on} style={{ width: 22, height: 22, marginTop: 2, accentColor: "var(--gold)" }}
            onChange={async (e) => {
              if (e.target.checked) {
                const r = await turnOnReminders();
                rem.setOn(r === "on");
                setNote(r === "on" ? "" : r === "denied" ? tr("Notifications are off for Cépage in your phone's settings.") : tr("Couldn't turn reminders on. Try again later."));
              } else { await disablePush(); rem.setOn(false); setNote(""); }
            }} />
          <span className="stack gap-2">
            <span style={{ fontWeight: 600 }}>{tr("Remind me on this phone")}</span>
            <span className="tiny muted">{tr("A notification when a bottle in your cellar should be opened. To send it, the names and dates of those wines are kept on the app’s server.")}</span>
          </span>
        </label>
      )}
      {note && <span className="tiny muted" role="status">{note}</span>}
    </section>
    </Sec>
  );
}

/** One section of Settings: a row with a title and a hint; the settings open below it on tap. */
function Sec({ id, title, hint, children }: { id: string; title: string; hint: string; children: React.ReactNode }) {
  const { hash } = useLocation();
  const [open, setOpen] = useState(() => hash === `#${id}`);
  useEffect(() => { if (hash === `#${id}`) setOpen(true); }, [hash, id]);
  return (
    <details className="set-sec" id={id} open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>
        <span className="stack gap-2 grow"><b>{tr(title)}</b><span className="tiny muted">{tr(hint)}</span></span>
        <span className="set-chev" aria-hidden="true">›</span>
      </summary>
      {open && <div className="set-body">{children}</div>}
    </details>
  );
}
