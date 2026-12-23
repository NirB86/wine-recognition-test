// After saving a tasting or a new wine the app returns home (#/?done=…): say it's saved, and offer
// the wine's page (the serving tip and "you may also like" after a tasting).
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { db } from "../lib/db";
import { tr } from "../lib/i18n";

export function SavedBanner() {
  const [p] = useSearchParams();
  const nav = useNavigate();
  const done = p.get("done"), key = p.get("key") ?? "", v = p.get("v"), t = p.get("t");
  const w = useLiveQuery(() => (key ? db.wines.get(key) : undefined), [key]);
  const [shown, setShown] = useState(true);
  useEffect(() => { setShown(true); }, [done, key, t]);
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
              ? <Link className="small" to={`${page}/details?${v ? `v=${v}&` : ""}saved=${t ?? ""}`}>{tr("Serving tip and wines like it ›")}</Link>
              : <>
                <Link className="small" to={`${page}/taste${v ? `?v=${v}` : ""}`}>{tr("Taste it now ›")}</Link>
                <Link className="small" to={`${page}/details${v ? `?v=${v}` : ""}`}>{tr("See the wine ›")}</Link>
              </>}
          </div>
          {p.get("barcode") === "saved" && <span className="tiny muted">{tr("Barcode saved: next time, scan the barcode to find this wine.")}</span>}
        </div>
        <button className="btn link small" aria-label={tr("Close")} onClick={close} style={{ padding: 0, height: "auto" }}>✕</button>
      </div>
    </div>
  );
}
