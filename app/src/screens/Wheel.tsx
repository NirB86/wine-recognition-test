// "What do you feel like?": spin the taste wheel, stop on a family (red fruit, citrus, honey…),
// and see which of your wines have that taste, and a grape to try next. Opened from the glass on
// Home and from the search on My wines.
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AromaWheel } from "../components/AromaWheel";
import { BackIcon } from "../components/Icons";
import { FAMILIES, listName, tryNext, winesFor, type WheelWine } from "../lib/wheel";
import { grapeName, tr } from "../lib/i18n";
import { useCollection } from "./Collection";

const KEY = "wheelFamily";

export function Wheel() {
  const nav = useNavigate();
  const items = useCollection();
  const [i, setI] = useState(() => { try { return Number(sessionStorage.getItem(KEY)) || 0; } catch { return 0; } });
  const pick = (n: number) => { setI(n); try { sessionStorage.setItem(KEY, String(n)); } catch { /* not allowed here */ } };
  const f = FAMILIES[i];
  const wines: WheelWine[] = useMemo(() => (items ?? []).filter((x) => x.tastings.length || x.bottles).map((x) => ({
    key: x.w.key, name: `${x.w.winery} ${x.w.name}`.trim(), type: x.w.type, grapes: x.w.grapes ?? [], noted: x.tastings.flatMap((t) => t.aromas),
  })), [items]);
  const matches = winesFor(f, wines);
  const [grape, type] = tryNext(f, wines);
  const byKey = new Map(wines.map((w) => [w.key, w]));

  return (
    <div className="screen wheel-screen">
      <div className="wheel-head">
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
        <div className="stack gap-2">
          <h1 className="glass-name">{tr("What do you feel like?")}</h1>
          <span className="glass-sub">{tr("Spin the wheel and stop on a taste.")}</span>
        </div>
      </div>

      <AromaWheel index={i} onChange={pick} />

      <div className="wheel-body" aria-live="polite">
        <div className="stack gap-4">
          <h2 className="wheel-family">{tr(f.name)}</h2>
          <p className="glass-small" style={{ color: "var(--text)" }}>{tr(f.like)}</p>
        </div>

        <div className="stack gap-8">
          <span className="glass-kicker">{tr("In your wines")}</span>
          {matches.length ? matches.map((m) => {
            const w = byKey.get(m.key);
            const why = m.noted.length
              ? tr("You noted {aromas}", { aromas: m.noted.slice(0, 2).map((a) => tr(a)).join(", ") })
              : tr("{grape} often has {aromas}", { grape: grapeName(w?.grapes[0] ?? ""), aromas: m.usual.slice(0, 2).map((a) => tr(a)).join(", ") });
            return (
              <Link key={m.key} to={`/wine/${encodeURIComponent(m.key)}`} className="wheel-wine">
                <span className="wheel-dot" style={{ background: f.colour }} aria-hidden="true" />
                <span className="grow stack gap-2" style={{ minWidth: 0 }}>
                  <span className="wheel-wine-name ellipsis" dir="auto">{m.name}</span>
                  <span className="glass-small">{why}</span>
                </span>
                <span aria-hidden="true" className="muted">›</span>
              </Link>
            );
          }) : (
            <p className="glass-small">{wines.length ? tr("None of your wines has this taste yet.") : tr("Your wines will show here once you taste or scan some.")}</p>
          )}
        </div>

        <Link to={`/find?grape=${encodeURIComponent(listName(grape))}&type=${encodeURIComponent(type)}&show=1`} className="wheel-try">
          <span className="stack gap-2">
            <span className="glass-kicker">{tr("Try next")}</span>
            <span className="wheel-wine-name" dir="auto">{grape}</span>
            <span className="glass-small">{tr("Known for this taste. See wines made from it ›")}</span>
          </span>
        </Link>
      </div>
    </div>
  );
}
