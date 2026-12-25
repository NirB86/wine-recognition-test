// The Tastings tab's sky: every wine you tasted is a star, on one screen with nothing to drag.
// Tap a star for the wine and the moment. Constellations join wines tasted with the same people
// (or at the same place). With tastings over several years, one year shows at a time.
// A twinkling "Drink soon" star is a bottle you own whose time is now.
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { layoutSky, SOON, type SkyIn } from "../lib/sky";
import { nextToOpen } from "../lib/nextToOpen";
import { CameraIcon, CloseIcon } from "./Icons";
import { fmtDate, num, tr } from "../lib/i18n";
import type { CollItem } from "../screens/Collection";

export function SkyView({ items }: { items: CollItem[] }) {
  const nav = useNavigate();
  const tasted = items.filter((i) => i.tastings.length);
  const years = useMemo(() => [...new Set(tasted.flatMap((i) => i.tastings.map((t) => t.date.slice(0, 4))))].sort().reverse(), [tasted]);
  const [year, setYear] = useState<string>(() => years[0] ?? "");
  const [sel, setSel] = useState<string | null>(null);
  const showYear = years.length > 1 ? (years.includes(year) || year === "all" ? year : years[0]) : "all";

  const wines = useMemo(() => tasted.flatMap((i): (SkyIn & { item: CollItem; date: string })[] => {
    const ts = i.tastings.filter((t) => showYear === "all" || t.date.startsWith(showYear)); // newest first
    if (!ts.length) return [];
    const withWho = ts.find((t) => t.people?.trim()), where = ts.find((t) => t.place?.trim());
    return [{ key: i.w.key, name: i.w.name || i.w.winery, type: i.w.type, rating: i.rating, people: withWho?.people, place: where?.place, item: i, date: ts[0].date }];
  }), [tasted, showYear]);
  const { stars, groups } = useMemo(() => layoutSky(wines), [wines]);
  const byKey = new Map(wines.map((w) => [w.key, w]));

  const next = nextToOpen(items.map((i) => ({ ...i, key: i.w.key })));
  const soon = next && (next.why.kind === "soon" || next.why.kind === "past") ? { item: next.item, past: next.why.kind === "past", year: next.why.year } : null;

  const picked = sel === "soon" ? null : sel ? byKey.get(sel) : undefined;
  const lines = groups.flatMap((_, gi) => {
    const ss = stars.filter((s) => s.group === gi);
    return ss.map((s, k) => ({ a: s, b: ss[(k + 1) % ss.length], skip: ss.length === 2 && k === 1 }))
      .filter((l) => !l.skip).map((l) => ({ ...l, gi }));
  });

  return (
    <div className="sky">
      <div className="sky-head">
        <h2 className="sky-title">{tr("Your sky")}</h2>
        <p className="sky-intro">{tr("Each star is a wine you tasted. Brighter means you loved it. Lines join wines you had with the same people or at the same place.")}</p>
        {years.length > 1 && (
          <div className="row gap-8 noscroll" style={{ overflowX: "auto" }} role="group" aria-label={tr("Year")}>
            {[...years, "all"].map((y) => (
              <button key={y} className={`sky-year ${showYear === y ? "on" : ""}`} aria-pressed={showYear === y} onClick={() => { setYear(y); setSel(null); }}>
                {y === "all" ? tr("All years") : y}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="sky-field" role="group" aria-label={tr("Your sky")}>
        <svg className="sky-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {lines.map((l, k) => <line key={k} x1={l.a.x * 100} y1={l.a.y * 100} x2={l.b.x * 100} y2={l.b.y * 100} vectorEffect="non-scaling-stroke" />)}
        </svg>
        {groups.map((g) => (
          <span key={g.label} className="sky-label" style={{ left: `${g.lx * 100}%`, top: `${g.ly * 100}%` }} dir="auto">
            {g.kind === "people" ? tr("With {people}", { people: g.label }) : g.label}
          </span>
        ))}
        {stars.map((s) => {
          const w = byKey.get(s.key)!;
          return (
            <button key={s.key} className={`sky-star ${sel === s.key ? "on" : ""}`} style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
              aria-label={`${w.item.w.winery} ${w.name}${w.rating ? `, ★${num(w.rating)}` : ""}`} aria-pressed={sel === s.key} onClick={() => setSel(s.key)}>
              <span style={{ width: s.size, height: s.size, background: s.tint, boxShadow: `0 0 ${s.size + 4}px ${Math.round(s.size / 3)}px ${s.tint}99` }} />
            </button>
          );
        })}
        {soon && (
          <button className="sky-soon" style={{ left: `${SOON[0] * 100}%`, top: `${SOON[1] * 100}%` }} onClick={() => setSel("soon")}
            aria-label={tr("Drink soon: {wine}", { wine: `${soon.item.w.winery} ${soon.item.w.name}` })}>
            <span className="sky-soon-dot" aria-hidden="true" />{tr("Drink soon")}
          </button>
        )}
        {!wines.length && (
          <div className="sky-empty">
            <p>{tr("Your first tasting will be your first star.")}</p>
            <button className="btn primary sky-btn" onClick={() => nav("/capture")}><CameraIcon s={18} />{tr("Scan a bottle")}</button>
          </div>
        )}

        {(picked || (sel === "soon" && soon)) && (
          <div className="sky-card" role="dialog" aria-label={picked ? picked.name : tr("Drink soon")}>
            <div className="row gap-12" style={{ alignItems: "flex-start" }}>
              <div className="grow stack gap-2" style={{ minWidth: 0 }}>
                {picked ? (
                  <>
                    <span className="glass-kicker">{fmtDate(picked.date, { day: "numeric", month: "short", year: "numeric" })}</span>
                    <span className="wheel-wine-name" dir="auto">{picked.item.w.winery} {picked.name}</span>
                    <span className="glass-small" dir="auto">{[picked.rating ? `★ ${num(picked.rating)}` : "", picked.people ? tr("With {people}", { people: picked.people.trim() }) : "", picked.place?.trim() ?? ""].filter(Boolean).join(" · ")}</span>
                  </>
                ) : soon && (
                  <>
                    <span className="glass-kicker">{tr("Drink soon")}</span>
                    <span className="wheel-wine-name" dir="auto">{soon.item.w.winery} {soon.item.w.name}</span>
                    <span className="glass-small">{soon.past ? tr("past its window ({year})", { year: soon.year }) : tr("drink by {year}", { year: soon.year })}</span>
                  </>
                )}
              </div>
              <button className="icon-btn sky-close" onClick={() => setSel(null)} aria-label={tr("Close")}><CloseIcon /></button>
            </div>
            <Link className="btn primary sky-btn" to={`/wine/${encodeURIComponent(picked ? picked.key : soon!.item.w.key)}`}>
              {picked ? tr("See this wine") : tr("Open it tonight")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
