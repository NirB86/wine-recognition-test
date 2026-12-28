// Home: scan first, then the two halves of your wine life kept apart: the bottles in your cellar
// (no stars until you taste one) and what you tasted lately (your stars). The rating glass is one
// tap away. Drawn after the 28 Dec 2026 mockups.
import { readQuiz } from "../lib/quiz";
import { DueCard } from "../components/DueCard";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CameraIcon, GearIcon, SearchIcon } from "../components/Icons";
import { LogoMark, Wordmark } from "../components/Logo";
import { SavedBanner } from "../components/SavedBanner";
import { UnsavedScan } from "../components/UnsavedScan";
import { Bottle } from "./GlassHome";
import { useCollection, type CollItem } from "./Collection";
import { glassFor, liquidColour } from "../lib/glass";
import { nextToOpen } from "../lib/nextToOpen";
import { serving } from "../lib/serving";
import { dropShared, readShared } from "../lib/sharedInbox";
import { fmtDate, num, plural, tr } from "../lib/i18n";
import { vintageLabel } from "../lib/types";

const wineLink = (i: CollItem) => `/wine/${encodeURIComponent(i.w.key)}${i.lastYear !== null ? `?v=${i.lastYear}` : ""}`;

export function Start() {
  const nav = useNavigate();
  const items = useCollection();
  const [shared, setShared] = useState(readShared);
  const all = items ?? [];
  const cellar = all.filter((i) => i.bottles > 0).sort((a, b) => b.last.localeCompare(a.last));
  const bottles = cellar.reduce((n, i) => n + i.bottles, 0);
  const tasted = all.flatMap((i) => i.tastings.map((t) => ({ i, t }))).sort((a, b) => b.t.date.localeCompare(a.t.date) || (b.t.createdAt ?? "").localeCompare(a.t.createdAt ?? ""));
  const next = nextToOpen(cellar.map((i) => ({ ...i, key: i.w.key })));
  const nextTemp = next ? serving({ type: next.item.w.type, grapes: next.item.w.grapes ?? [], name: next.item.w.name, region: next.item.w.region }).temp.c : "";
  const share = shared.find((s) => !all.some((i) => i.w.key === s.key));

  return (
    <div className="screen with-nav start">
      <header className="start-top">
        <span className="row gap-8" style={{ alignItems: "center" }}><LogoMark size={34} /><Wordmark size={28} /></span>
        <div className="row" style={{ alignItems: "center" }}>
          <Link to="/wines?search=1" aria-label={tr("Search: have I tasted it?")} className="icon-btn"><SearchIcon /></Link>
          <Link to="/settings" aria-label={tr("Settings")} className="icon-btn"><GearIcon /></Link>
        </div>
      </header>
      <h1 className="sr-only">{tr("Home")}</h1>
      <SavedBanner />
      <UnsavedScan />

      <div className="start-body">
        <button className="start-scan" onClick={() => nav("/capture")}>
          <span className="start-scan-icon" aria-hidden="true"><CameraIcon s={28} /></span>
          <span className="stack" style={{ gap: 2, textAlign: "start" }}>
            <span className="start-scan-title">{tr("Scan a bottle")}</span>
            <span className="start-scan-sub">{tr("Point at the label. We find the wine.")}</span>
          </span>
        </button>

        {items && !readQuiz() && all.filter((i) => i.rating !== null).length < 3 && (
          <Link to="/quiz" className="start-quiz">
            <span className="stack" style={{ gap: 2 }}>
              <b>{tr("Which wines will you like?")}</b>
              <span className="small">{tr("Take the 30-second taste quiz: no wine knowledge needed.")}</span>
            </span>
            <span aria-hidden="true" style={{ marginInlineStart: "auto", fontSize: 20 }}>›</span>
          </Link>
        )}

        <Link to="/list" className="start-list-link">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" style={{ flexShrink: 0, color: "var(--gold)" }}>
            <rect x="4" y="2.5" width="18" height="21" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M8 8h10M8 12h10M8 16h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <span className="stack" style={{ gap: 1 }}>
            <b>{tr("At a restaurant? Scan the wine list")}</b>
            <span className="tiny muted">{tr("See what you've tasted, and what fits your taste")}</span>
          </span>
          <span aria-hidden="true" style={{ marginInlineStart: "auto" }}>›</span>
        </Link>
        <Link to="/pair" className="start-list-link">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" style={{ flexShrink: 0, color: "var(--gold)" }}>
            <circle cx="13" cy="14" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="13" cy="14" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M2.5 4v6M1 4v3.5a1.5 1.5 0 003 0V4M24 4c-1.5 1-2 3-2 5h2v8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
          <span className="stack" style={{ gap: 1 }}>
            <b>{tr("What to open with dinner?")}</b>
            <span className="tiny muted">{tr("Type the dish, see which of your bottles fit")}</span>
          </span>
          <span aria-hidden="true" style={{ marginInlineStart: "auto" }}>›</span>
        </Link>

        {items && all.length === 0 && (
          <div className="stack gap-10">
            <p style={{ fontSize: 16, lineHeight: 1.45, margin: 0 }}>{tr("Find a wine to see if you've had it, then rate it so you remember.")}</p>
            <Link to="/wines?search=1" className="btn">{tr("Type a name")}</Link>
            <Link to="/glass" className="small">{tr("New to wine? Try the practice glass")}</Link>
          </div>
        )}

        {share && (
          <div className="start-note" role="status">
            <span className="small grow" dir="auto">{share.from
              ? tr("{name} shared {wine} with you.", { name: share.from, wine: share.name })
              : tr("A friend shared {wine} with you.", { wine: share.name })}{" "}
              <Link to={`/shared?w=${share.link}`}>{tr("See it")}</Link></span>
            <button className="btn link tiny" style={{ height: 36, padding: 0 }} aria-label={tr("Dismiss")}
              onClick={() => { dropShared(share.key); setShared(readShared()); }}>✕</button>
          </div>
        )}

        <DueCard />

        {all.length > 0 && (
          <section className="stack gap-10" aria-labelledby="h-cellar">
            <div className="start-head">
              <h2 id="h-cellar">{tr("In your cellar")}</h2>
              <Link to="/wines?tab=cellar">{bottles ? `${plural(bottles, "1 bottle", "{n} bottles")} ›` : tr("Open")}</Link>
            </div>
            {cellar.length ? (
              <>
                <div className="start-shelf">
                  {cellar.slice(0, 4).map((i) => (
                    <Link key={i.w.key} to={wineLink(i)} className="start-bottle" aria-label={`${i.w.winery} ${i.w.name}, ${plural(i.bottles, "1 bottle", "{n} bottles")}`}>
                      <Bottle kind={glassFor(i.w.type, i.w.grapes)} colour={liquidColour(i.w.type, i.w.grapes)} />
                      <span className="start-bottle-name" dir="auto">{i.w.winery}<br />{i.w.name}</span>
                      <span className="tiny muted">×{i.bottles}</span>
                    </Link>
                  ))}
                </div>
                {next && (
                  <p className="small muted" style={{ margin: 0 }} dir="auto">{tr("Open next:")}{" "}
                    <Link to={wineLink(next.item)} style={{ color: "var(--text)", fontWeight: 700 }}>{next.item.w.winery} {next.item.w.name}</Link>
                    {nextTemp ? `, ${nextTemp}` : ""}</p>
                )}
              </>
            ) : (
              <p className="start-empty small">{tr("No bottles yet. Scanned a bottle you own? On its page, tap + to put it in your cellar.")}</p>
            )}
          </section>
        )}

        {all.length > 0 && (
          <section className="stack gap-8" aria-labelledby="h-tasted">
            <div className="start-head">
              <h2 id="h-tasted">{tr("Recently tasted")}</h2>
              {tasted.length > 0 && <Link to="/collection">{tr("All {n}", { n: tasted.length })} ›</Link>}
            </div>
            {tasted.length ? (
              <div className="start-list">
                {tasted.slice(0, 3).map(({ i, t }) => (
                  <Link key={t.id} to={`/wine/${encodeURIComponent(i.w.key)}?v=${t.year}`} className="start-row">
                    <span className="stack grow" style={{ gap: 2, minWidth: 0 }}>
                      <b><bdi>{i.w.winery}</bdi></b>
                      <span><bdi>{i.w.name}{t.year ? ` ${vintageLabel(t.year)}` : ""}</bdi></span>
                      <span className="tiny muted"><bdi>{[fmtDate(t.date, { day: "numeric", month: "short" }), t.people && tr("with {who}", { who: t.people }), t.place].filter(Boolean).join(" · ")}</bdi></span>
                    </span>
                    <b className="gold" style={{ whiteSpace: "nowrap" }}>★ {num(t.rating)}</b>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="start-empty small">{tr("Nothing rated yet. Drinking a wine? Open it and tap Taste & rate.")}</p>
            )}
          </section>
        )}

        {all.length > 0 && <Link to="/glass" className="small" style={{ alignSelf: "center" }}>{tr("Rate with the glass: swirl, then pour")}</Link>}
      </div>
    </div>
  );
}
