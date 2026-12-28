// Home: one big Scan button, two shortcuts (wine list, dinner), then your last three wines.
// Everything else is under My wines and Me. Simplified 28 Dec 2026 (direction A).
import { readQuiz } from "../lib/quiz";
import { DueCard } from "../components/DueCard";
import { BackupNudge } from "../components/BackupNudge";
import { TonightButton } from "../components/Tonight";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CameraIcon, GearIcon, SearchIcon } from "../components/Icons";
import { LogoMark, Wordmark } from "../components/Logo";
import { SavedBanner } from "../components/SavedBanner";
import { UnsavedScan } from "../components/UnsavedScan";
import { useCollection, type CollItem } from "./Collection";
import { dropShared, readShared } from "../lib/sharedInbox";
import { num, plural, tr } from "../lib/i18n";
import { vintageLabel } from "../lib/types";

const wineLink = (i: CollItem) => `/wine/${encodeURIComponent(i.w.key)}${i.lastYear !== null ? `?v=${i.lastYear}` : ""}`;

export function Start() {
  const nav = useNavigate();
  const items = useCollection();
  const [shared, setShared] = useState(readShared);
  const [showQuiz, setShowQuiz] = useState(() => { try { return !localStorage.getItem("cepage-quiz-skip"); } catch { return true; } });
  const all = items ?? [];
  // Your last wines: tasted or kept, newest first (one list, not two).
  const recent = [...all].sort((a, b) => b.last.localeCompare(a.last)).slice(0, 3);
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
        <button className="start-hero" onClick={() => nav("/capture")}>
          <span className="start-hero-icon" aria-hidden="true"><CameraIcon s={44} /></span>
          <span className="start-hero-title">{tr("Scan a bottle")}</span>
          <span className="start-hero-sub">{tr("Point at the label. We find the wine.")}</span>
        </button>

        <div className={`start-also ${all.some((i) => i.bottles > 0) ? "four" : ""}`}>
          <TonightButton items={all} />
          <Link to="/glasses">{tr("Glasses")}</Link>
          <Link to="/list">{tr("Wine list")}</Link>
          <Link to="/pair">{tr("Dinner")}</Link>
        </div>

        {items && showQuiz && !readQuiz() && all.filter((i) => i.rating !== null).length < 3 && (
          <div className="start-quiz-wrap">
            <Link to="/quiz" className="start-quiz">
              <span className="stack" style={{ gap: 2 }}>
                <b>{tr("Which wines will you like?")}</b>
                <span className="small">{tr("Take the 30-second taste quiz: no wine knowledge needed.")}</span>
              </span>
              <span aria-hidden="true" style={{ marginInlineStart: "auto", fontSize: 20 }}>›</span>
            </Link>
            <button className="start-quiz-skip" onClick={() => { try { localStorage.setItem("cepage-quiz-skip", "1"); } catch { /* private mode */ } setShowQuiz(false); }}>{tr("No thanks")}</button>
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
        <BackupNudge />

        {items && all.length === 0 && (
          <div className="stack gap-10">
            <p style={{ fontSize: 16, lineHeight: 1.45, margin: 0 }}>{tr("Find a wine to see if you've had it, then rate it so you remember.")}</p>
            <Link to="/wines?search=1" className="btn">{tr("Type a name")}</Link>
          </div>
        )}

        {recent.length > 0 && (
          <section className="stack gap-10" aria-labelledby="h-recent">
            <div className="start-head">
              <h2 id="h-recent">{tr("Your last wines")}</h2>
              <Link to="/wines">{tr("See all {n}", { n: all.length })} ›</Link>
            </div>
            <div className="start-list">
              {recent.map((i) => (
                <Link key={i.w.key} to={wineLink(i)} className="start-row">
                  <span className="stack grow" style={{ gap: 2, minWidth: 0 }}>
                    <b><bdi>{i.w.winery}</bdi></b>
                    <span><bdi>{i.w.name}{i.lastYear ? ` ${vintageLabel(i.lastYear)}` : ""}</bdi></span>
                  </span>
                  {i.rating !== null
                    ? <b className="gold" style={{ whiteSpace: "nowrap" }}>★ {num(i.rating)}</b>
                    : i.bottles > 0 ? <span className="small muted" style={{ whiteSpace: "nowrap" }}>{plural(i.bottles, "1 bottle", "{n} bottles")}</span> : null}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
