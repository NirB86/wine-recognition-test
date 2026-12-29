// The "Share with a friend" sheet on a wine's page: what goes in the link, then the share sheet or a copy.
import { useEffect, useState } from "react";
import { getSetting, setSetting } from "../lib/db";
import { tr } from "../lib/i18n";
import { NOTE_MAX, sendWine, shareText, shareUrl, type SharedWine } from "../lib/shareWine";
import { vintageLabel } from "../lib/types";
import { Sheet } from "./Sheet";
import { ShareIcon } from "./Icons";
import { stars } from "./bits";

export function ShareWine({ wine, mine, onClose }: { wine: SharedWine; mine?: { rating: number; note?: string }; onClose: () => void }) {
  const [withMine, setWithMine] = useState(!!mine);
  const [note, setNote] = useState((mine?.note ?? "").slice(0, NOTE_MAX));
  const [from, setFrom] = useState("");
  const [msg, setMsg] = useState("");
  const [manual, setManual] = useState("");
  useEffect(() => { getSetting("shareName", "").then(setFrom); }, []);

  const x: SharedWine = { ...wine, rating: withMine ? mine?.rating : undefined, note: withMine ? note : undefined, from };
  const canShare = typeof navigator.share === "function";

  async function send(how: "share" | "copy") {
    await setSetting("shareName", from.trim());
    const r = await sendWine(x, how);
    if (r === "copied") setMsg(tr("Link copied. Paste it in a message to your friend."));
    else if (r === "failed") { setManual(`${shareText(x)}\n${shareUrl(x)}`); setMsg(""); }
    else if (r === "shared") onClose();
  }

  return (
    <Sheet title={tr("Share with a friend")} onClose={onClose}>
      <p className="small muted">{tr("Your friend gets a link that opens this wine in Corkino, no account needed, and can keep it on their list.")}</p>
      <div className="notice stack gap-4">
        <b dir="auto">{wine.winery} <i>{wine.name}</i>{wine.year !== null ? ` · ${vintageLabel(wine.year)}` : ""}</b>
        {withMine && mine && <span className="gold small">{stars(mine.rating)}</span>}
        {withMine && note.trim() && <span className="small" dir="auto">“{note.trim()}”</span>}
      </div>
      {mine && (
        <label className="row gap-8" style={{ alignItems: "center", minHeight: 44 }}>
          <input type="checkbox" checked={withMine} onChange={(e) => setWithMine(e.target.checked)} style={{ width: 20, height: 20 }} />
          <span className="small">{tr("Include my stars and a note")}</span>
        </label>
      )}
      {withMine && mine && (
        <label className="stack gap-6">
          <span className="label">{tr("Note for your friend")}</span>
          <textarea className="input" dir="auto" rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={tr("What you liked, what to eat with it…")} style={{ height: "auto", paddingTop: 10 }} />
        </label>
      )}
      <label className="stack gap-6">
        <span className="label">{tr("Your name, so your friend knows who it's from")}</span>
        <input className="input" dir="auto" maxLength={40} value={from} onChange={(e) => setFrom(e.target.value)} autoComplete="given-name" />
      </label>
      <div className="row gap-8">
        {canShare && <button className="btn primary" style={{ flex: 1 }} onClick={() => send("share")}><ShareIcon s={16} /> {tr("Share")}</button>}
        <button className={`btn ${canShare ? "" : "primary"}`} style={{ flex: 1 }} onClick={() => send("copy")}>{tr("Copy link")}</button>
      </div>
      {manual && (
        <div className="stack gap-6">
          <span className="small">{tr("Copying isn't allowed here. Tap in the box, Select All, then Copy.")}</span>
          <textarea aria-label={tr("Link to share")} readOnly value={manual} rows={4} style={{ width: "100%", fontSize: 12 }} onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
      {msg && <div className="notice" role="status">{msg}</div>}
    </Sheet>
  );
}
