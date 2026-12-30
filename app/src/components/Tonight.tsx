// Home's "At home" row (Corkino) or "Tonight" button: one bottle from your cellar to open now, with why; "Another" for the next.
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Sheet } from "./Sheet";
import { PinIcon } from "./Icons";
import { useRated } from "./Fit";
import { tonightPicks } from "../lib/tonight";
import { plural, tr } from "../lib/i18n";
import { vintageLabel } from "../lib/types";
import type { CollItem } from "../screens/Collection";

export function TonightButton({ items, className = "start-tonight", children }: { items: CollItem[]; className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const rated = useRated() ?? [];
  const cellar = items.filter((i) => i.bottles > 0);
  if (!cellar.length) return null;
  const picks = open ? tonightPicks(cellar, rated) : [];
  const p = picks[at % Math.max(1, picks.length)];
  return (
    <>
      <button className={className} onClick={() => { setAt(0); setOpen(true); }}>{children ?? tr("Tonight")}</button>
      {open && p && (
        <Sheet title={tr("Tonight, from your cellar")} onClose={() => setOpen(false)}>
          <div className="stack gap-12 tonight">
            <div className="stack gap-2">
              <b className="tonight-winery"><bdi>{p.item.w.winery}</bdi></b>
              <span className="tonight-name"><bdi>{p.item.w.name}{p.item.stockYear ? ` ${vintageLabel(p.item.stockYear)}` : ""}</bdi></span>
              <span className="small gold" style={{ fontWeight: 600 }}>{tr(p.why, { n: p.n ?? "" })}</span>
              {p.item.place && <span className="small wine-place" dir="auto"><PinIcon s={14} /> {tr("It's in: {place}", { place: p.item.place })}</span>}
              <span className="tiny muted">{plural(p.item.bottles, "1 bottle", "{n} bottles")}{picks.length > 1 ? ` · ${tr("{a} of {b}", { a: (at % picks.length) + 1, b: picks.length })}` : ""}</span>
            </div>
            <Link className="btn primary" to={`/wine/${encodeURIComponent(p.item.w.key)}${p.item.stockYear ? `?v=${p.item.stockYear}` : ""}`} onClick={() => setOpen(false)}>{tr("Open this one")}</Link>
            <div className="row gap-8" style={{ alignItems: "stretch" }}>
              {picks.length > 1 && <button className="btn" style={{ flex: 1, height: "auto", minHeight: 52 }} onClick={() => setAt((n) => n + 1)}>{tr("Another")}</button>}
              <Link className="btn" style={{ flex: 1, height: "auto", minHeight: 52, paddingBlock: 8, textAlign: "center", lineHeight: 1.2 }} to="/pair" onClick={() => setOpen(false)}>{tr("Pair with food")}</Link>
            </div>
          </div>
        </Sheet>
      )}
    </>
  );
}
