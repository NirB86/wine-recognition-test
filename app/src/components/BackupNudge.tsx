// A gentle nudge on Home: with ten wines or more, not signed in to sync, and no backup file saved in the
// last two months, the collection lives only on this phone. "Later" hides it for a month.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db, today } from "../lib/db";
import { download, exportAll } from "../lib/exportData";
import { getConfig, onStatus } from "../lib/sync";
import { tr } from "../lib/i18n";

export const BACKUP_AT = "cepage-backup-at";
const LATER = "cepage-backup-later";
const MIN_WINES = 10;
const read = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

/** Save the backup file, and remember when (Settings and the nudge both use this). */
export async function saveBackup() {
  const blob = await exportAll(), name = `corkino-backup-${today()}.json`;
  // On phones, the share sheet ("Save to Files") instead of a file preview that offers whatever app claims JSON
  try { localStorage.setItem(BACKUP_AT, today()); } catch { /* private mode */ }
  const file = new File([blob], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) {
      if ((e as Error).name === "AbortError") return; // closed the sheet
    }
  }
  download(blob, name);
}

/** Should the nudge show? Pure, for the tests. */
export function needsBackup(o: { wines: number; signedIn: boolean; backupAt: string; laterUntil: string; today: string }): boolean {
  if (o.wines < MIN_WINES || o.signedIn) return false;
  if (o.laterUntil && o.laterUntil > o.today) return false;
  const twoMonths = new Date(new Date(o.today).getTime() - 60 * 864e5).toISOString().slice(0, 10);
  return !o.backupAt || o.backupAt < twoMonths;
}

export function BackupNudge() {
  const wines = useLiveQuery(() => db.wines.count(), []) ?? 0;
  const [signedIn, setSignedIn] = useState(true); // until the sync status says otherwise: no flash
  const [canSync, setCanSync] = useState(false);
  const [, redraw] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => onStatus((s) => setSignedIn(!!s.email || s.state === "ok" || s.state === "syncing")), []);
  useEffect(() => { getConfig().then((c) => setCanSync(!!c)); }, []);
  if (done) return (
    <section className="tip-card backup-nudge" role="status">
      <b>{tr("Backup saved.")}</b> {tr("Keep the file somewhere safe: email it to yourself or put it in iCloud Drive or Google Drive.")}
    </section>
  );
  if (!needsBackup({ wines, signedIn, backupAt: read(BACKUP_AT), laterUntil: read(LATER), today: today() })) return null;
  return (
    <section className="backup-nudge" aria-labelledby="h-backup">
      <h2 id="h-backup">{tr("Keep your wines safe")}</h2>
      <p className="small">{tr("Your {n} wines are only on this phone. If it's lost or reset, they're gone.", { n: wines })}</p>
      <div className="row gap-8" style={{ flexWrap: "wrap" }}>
        <button className="btn primary" onClick={async () => { await saveBackup(); setDone(true); }}>{tr("Save a backup file")}</button>
        {canSync && <Link className="btn" to="/settings">{tr("Sign in to sync")}</Link>}
        <button className="btn link" onClick={() => { try { localStorage.setItem(LATER, daysAgo(-30)); } catch { /* private mode */ } redraw((n) => n + 1); }}>{tr("Later")}</button>
      </div>
    </section>
  );
}
