// Settings: the scan log's totals, and ways to get it off the phone (copy, file) or clear it.
import { useEffect, useState } from "react";
import { clearScanLog, scanLog, summarise, toCsv, type ScanEntry } from "../lib/scanLog";
import { download } from "../lib/exportData";
import { today } from "../lib/db";
import { tr } from "../lib/i18n";

export function ScanLogBox() {
  const [log, setLog] = useState<ScanEntry[] | null>(null);
  const [msg, setMsg] = useState("");
  const [manual, setManual] = useState("");
  useEffect(() => void scanLog().then(setLog), []);
  if (!log) return null;
  const s = summarise(log);
  const csv = () => new Blob([toCsv(log)], { type: "text/csv" });

  async function copy() {
    try {
      await navigator.clipboard.writeText(toCsv(log!));
      setMsg(tr("Copied. Paste it into a message, a note or a spreadsheet."));
    } catch {
      setManual(toCsv(log!)); // copying not allowed here: show it to copy by hand
    }
  }

  return (
    <section className="stack gap-12" aria-labelledby="scanlog-head">
      <span className="eyebrow" id="scanlog-head">{tr("Scan log")}</span>
      <p className="small muted">{tr("Every label scan is noted on this device (never synced): what was read, what was suggested and what you picked. Useful to see how well recognition works on your bottles.")}</p>
      {s.scans === 0 ? <p className="small">{tr("No scans yet.")}</p> : (
        <div className="facts-row" role="group" aria-label={tr("Scan results")}>
          <div className="stack gap-2"><span className="caps">{tr("Scans")}</span><b>{s.scans}</b></div>
          <div className="stack gap-2"><span className="caps">{tr("Right first time")}</span><b>{s.first}</b></div>
          <div className="stack gap-2"><span className="caps">{tr("Top 5")}</span><b>{s.top5}</b></div>
          <div className="stack gap-2"><span className="caps">{tr("Missed")}</span><b>{s.missed + s.left}</b></div>
          <div className="stack gap-2"><span className="caps">{tr("Median")}</span><b>{s.medianSec !== null ? `${s.medianSec} s` : "—"}</b></div>
        </div>
      )}
      {s.scans > 0 && (
        <div className="row gap-8" style={{ flexWrap: "wrap" }}>
          <button className="btn" onClick={copy}>{tr("Copy the scan log")}</button>
          <button className="btn link small" onClick={() => download(csv(), `corkino-scans-${today()}.csv`)}>{tr("Save the scan log as a file")}</button>
          <button className="btn link small" onClick={async () => {
            if (!confirm(tr("Clear the scan log? Your wines and tastings stay."))) return;
            await clearScanLog();
            setLog([]);
            setMsg(tr("Scan log cleared."));
          }}>{tr("Clear")}</button>
        </div>
      )}
      {manual && <textarea aria-label={tr("Your scan log")} readOnly value={manual} rows={5} style={{ width: "100%", fontSize: 12 }} onFocus={(e) => e.target.select()} />}
      {msg && <div className="notice" role="status">{msg}</div>}
    </section>
  );
}
