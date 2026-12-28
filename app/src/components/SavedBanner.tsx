// After saving a tasting or a new wine the app returns home (#/?done=…): say it's saved, and offer
// the wine's page (the serving tip and "you may also like" after a tasting).
import { LevelLine } from "./Level";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { db } from "../lib/db";
import { tr } from "../lib/i18n";
import { suggestWine } from "../lib/suggestWine";

// Wines we already asked about after saving: ask once per wine, never again.
const ASKED = "cepage-suggest-asked";
const askedBefore = (key: string) => { try { return (JSON.parse(localStorage.getItem(ASKED) ?? "[]") as string[]).includes(key); } catch { return true; } };
const markAsked = (key: string) => {
  try { localStorage.setItem(ASKED, JSON.stringify([key, ...(JSON.parse(localStorage.getItem(ASKED) ?? "[]") as string[])].slice(0, 200))); } catch { /* storage not allowed */ }
};

export function SavedBanner() {
  const [p] = useSearchParams();
  const nav = useNavigate();
  const done = p.get("done"), key = p.get("key") ?? "", v = p.get("v"), t = p.get("t");
  const w = useLiveQuery(() => (key ? db.wines.get(key) : undefined), [key]);
  const [shown, setShown] = useState(true);
  useEffect(() => { setShown(true); }, [done, key, t]);
  // A new wine saved without sending it to us: one short ask, once for this wine.
  const [ask] = useState(() => p.get("ask") === "1" && !askedBefore(key));
  const [sent, setSent] = useState<"" | "sent" | "queued">("");
  useEffect(() => { if (ask) markAsked(key); }, [ask, key]);
  if (!done || !key || !shown) return null;
  const name = w ? `${w.winery} ${w.name}`.trim() : "";
  const close = () => { setShown(false); nav("/", { replace: true }); };
  const page = `/wine/${encodeURIComponent(key)}`;
  return (
    <div className="saved-banner" role="status">
      <div className="row gap-10" style={{ alignItems: "flex-start" }}>
        <span className="saved-tick" aria-hidden>✓</span>
        <div className="grow stack gap-4">
          <b>{done === "tasting" ? tr("Tasting saved") : tr("Wine saved")}</b>
          {name && <span className="small ellipsis" dir="auto">{name}</span>}
          <div className="row gap-14" style={{ flexWrap: "wrap", marginTop: 4 }}>
            {done === "tasting"
              ? <Link className="small" to={`${page}?${v ? `v=${v}&` : ""}saved=${t ?? ""}`}>{tr("Serving tip and wines like it ›")}</Link>
              : <>
                <Link className="small" to={`${page}/taste${v ? `?v=${v}` : ""}`}>{tr("Taste it now ›")}</Link>
                <Link className="small" to={`${page}${v ? `?v=${v}` : ""}`}>{tr("See the wine ›")}</Link>
              </>}
          </div>
          {ask && done === "wine" && w?.source === "private" && (sent ? (
            <span className="tiny" style={{ color: "var(--green)", fontWeight: 600 }}>{sent === "sent" ? tr("Thank you! We'll look at it.") : tr("Thank you! It will be sent when the app can reach the internet.")}</span>
          ) : (
            <div className="saved-ask">
              <span className="small">{tr("Thanks! Want to help others find this wine too?")}</span>
              <button className="btn link small" style={{ height: 36, padding: 0 }} onClick={async () => setSent(await suggestWine(w))}>{tr("Send its details")}</button>
              <span className="tiny muted">{tr("Only the wine's details: no notes, photos or name.")}</span>
            </div>
          ))}
          {done === "tasting" && <LevelLine />}
          {p.get("barcode") === "saved" && <span className="tiny muted">{tr("Barcode saved: next time, scan the barcode to find this wine.")}</span>}
        </div>
        <button className="btn link small" aria-label={tr("Close")} onClick={close} style={{ padding: 0, height: "auto" }}>✕</button>
      </div>
    </div>
  );
}
