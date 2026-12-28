// Drink-window alerts: bottles in your cellar that are past their best years or in their last one,
// on Home, with "remind me next month". The count also goes on the app icon where the phone allows it.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { dueBottles, type DueBottle } from "../lib/drinkWindow";
import { plural, tr } from "../lib/i18n";
import type { StoredWine } from "../lib/types";
import { vintageLabel } from "../lib/types";

const SNOOZE = "cepage-drink-snooze";
const readSnooze = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem(SNOOZE) ?? "{}"); } catch { return {}; } };

/** Bottles to open now, and the wines they are. */
export function useDue(): { due: DueBottle[]; wines: Map<string, StoredWine>; snooze: (d: DueBottle) => void } {
  const [snoozed, setSnoozed] = useState(readSnooze);
  const data = useLiveQuery(async () => {
    const [wines, vintages] = await Promise.all([db.wines.toArray(), db.vintages.toArray()]);
    return { wines: new Map(wines.map((w) => [w.key, w])), vintages };
  }, []);
  const due = data ? dueBottles(data.wines, data.vintages, snoozed) : [];
  const snooze = (d: DueBottle) => {
    const until = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    const next = { ...readSnooze(), [`${d.key}|${d.year}`]: until };
    localStorage.setItem(SNOOZE, JSON.stringify(next));
    setSnoozed(next);
  };
  return { due, wines: data?.wines ?? new Map(), snooze };
}

/** The number on the app icon (installed app, where the phone supports it): bottles to open. */
export function useAppBadge() {
  const { due } = useDue();
  const n = due.length;
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (!nav.setAppBadge) return;
    (n ? nav.setAppBadge(n) : nav.clearAppBadge?.())?.catch(() => {});
  }, [n]);
}

export function whenText(d: DueBottle, thisYear = new Date().getFullYear()): string {
  if (d.due === "past") return d.win.estimated ? tr("Past its usual best years (to {year})", { year: d.win.to }) : tr("Past the window you set ({year})", { year: d.win.to });
  if (d.win.to === thisYear) return tr("Last year of its best years");
  return tr("Best by {year}", { year: d.win.to });
}

export function DueCard() {
  const { due, wines, snooze } = useDue();
  const [askIcon, setAskIcon] = useState(() =>
    "setAppBadge" in navigator && typeof Notification !== "undefined" && Notification.permission === "default"
    && matchMedia("(display-mode: standalone)").matches && !localStorage.getItem("cepage-badge-asked"));
  if (!due.length) return null;
  return (
    <section className="due-card stack gap-10" aria-labelledby="h-due">
      <div className="stack" style={{ gap: 2 }}>
        <h2 id="h-due">{tr("Time to open")}</h2>
        <span className="tiny muted">{tr("Bottles at the end of their best years")}</span>
      </div>
      <div className="stack gap-8">
        {due.slice(0, 4).map((d) => {
          const w = wines.get(d.key);
          if (!w) return null;
          return (
            <div key={`${d.key}|${d.year}`} className="due-row">
              <Link to={`/wine/${encodeURIComponent(d.key)}?v=${d.year}`} className="stack" style={{ gap: 2, color: "inherit", textDecoration: "none" }}>
                <b><bdi>{w.winery}</bdi></b>
                <span><bdi>{w.name} {vintageLabel(d.year)}</bdi></span>
                <span className="tiny" style={{ marginTop: 2, color: d.due === "past" ? "var(--danger)" : "var(--gold)", fontWeight: 600 }}>
                  {whenText(d)} · {plural(d.bottles, "1 bottle", "{n} bottles")}</span>
              </Link>
              <button className="due-later" onClick={() => snooze(d)}>{tr("Remind me next month")}</button>
            </div>
          );
        })}
        {due.length > 4 && <Link to="/wines?tab=cellar" className="tiny">{tr("And {n} more in your cellar", { n: due.length - 4 })} ›</Link>}
      </div>
      {due.some((d) => d.win.estimated) && <span className="tiny muted">{tr("Usual best years for the style and vintage: our estimate. Set your own on the wine's page.")}</span>}
      {askIcon && (
        <button className="btn link tiny" style={{ alignSelf: "flex-start", height: 36, padding: 0 }}
          onClick={async () => { localStorage.setItem("cepage-badge-asked", "1"); setAskIcon(false); await Notification.requestPermission().catch(() => {}); }}>
          {tr("Show this count on the app icon")}</button>
      )}
    </section>
  );
}
