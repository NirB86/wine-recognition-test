// Drink-window alerts: bottles in your cellar that are past their best years or in their last one,
// on Home, with "remind me next month". The count also goes on the app icon where the phone allows it.
import { Moment } from "./Moments";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { dueBottles, type DueBottle } from "../lib/drinkWindow";
import { tr } from "../lib/i18n";
import type { StoredWine } from "../lib/types";
import { vintageLabel } from "../lib/types";
import { buildReminders, enablePush, pushKey, pushOn, pushSupported, savePush } from "../lib/push";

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

/** With reminders on: the server's list follows the cellar (bottles added or opened, "Later"). */
export function usePushSync() {
  const [snoozed] = useState(readSnooze);
  const data = useLiveQuery(async () => {
    if (!pushOn()) return null;
    const [wines, vintages] = await Promise.all([db.wines.toArray(), db.vintages.toArray()]);
    return buildReminders(new Map(wines.map((w) => [w.key, w])), vintages, { ...snoozed, ...readSnooze() });
  }, []);
  const stamp = JSON.stringify(data);
  useEffect(() => {
    if (!data) return;
    const t = setTimeout(() => { savePush(data).catch(() => {}); }, 3000);
    return () => clearTimeout(t);
  }, [stamp]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Turn reminders on from Home or Settings: the cellar's reminders go with the request. */
export async function turnOnReminders(): Promise<"on" | "denied" | "failed"> {
  const [wines, vintages] = await Promise.all([db.wines.toArray(), db.vintages.toArray()]);
  return enablePush(buildReminders(new Map(wines.map((w) => [w.key, w])), vintages, readSnooze()));
}

/** Can this phone get reminders now (supported, function deployed), and are they on? */
export function useReminders(): { offer: boolean; on: boolean; setOn: (b: boolean) => void } {
  const [on, setOn] = useState(pushOn);
  const [ready, setReady] = useState(false);
  useEffect(() => { if (pushSupported()) pushKey().then((k) => setReady(!!k)); }, []);
  return { offer: ready, on, setOn };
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
  const rem = useReminders();
  const [note, setNote] = useState("");
  if (!due.length) return null;
  // Compact: two bottles at most, each winery over name, with when and a small "Later" on the side.
  return (
    <section className="due-card due-compact" aria-labelledby="h-due">
      <h2 id="h-due" className="moment-row"><Moment kind="hop" size={36} />{tr("Time to open")}</h2>
      {due.slice(0, 2).map((d) => {
        const w = wines.get(d.key);
        if (!w) return null;
        return (
          <div key={`${d.key}|${d.year}`} className="due-line">
            <Link to={`/wine/${encodeURIComponent(d.key)}?v=${d.year}`} className="due-name">
              <b><bdi>{w.winery}</bdi></b>
              <span><bdi>{w.name} {vintageLabel(d.year)}</bdi></span>
              <span className="tiny" style={{ color: d.due === "past" ? "var(--danger)" : "var(--gold)", fontWeight: 600 }}>{whenText(d)}{d.win.estimated ? ` (${tr("our estimate")})` : ""}</span>
            </Link>
            <button className="due-later" onClick={() => snooze(d)} aria-label={tr("Remind me next month")}>{tr("Later")}</button>
          </div>
        );
      })}
      {due.length > 2 && <Link to="/wines?tab=cellar" className="small">{tr("And {n} more in your cellar", { n: due.length - 2 })} ›</Link>}
      {rem.offer && !rem.on && (
        <button className="btn link tiny" style={{ alignSelf: "flex-start", minHeight: 44, padding: 0 }}
          onClick={async () => { const r = await turnOnReminders(); if (r === "on") rem.setOn(true); setNote(r === "on" ? tr("Reminders on: we'll let you know when a bottle should be opened.") : r === "denied" ? tr("Notifications are off for Corkino in your phone's settings.") : tr("Couldn't turn reminders on. Try again later.")); }}>
          🔔 {tr("Remind me on this phone")}</button>
      )}
      {!rem.offer && askIcon && (
        <button className="btn link tiny" style={{ alignSelf: "flex-start", height: 36, padding: 0 }}
          onClick={async () => { localStorage.setItem("cepage-badge-asked", "1"); setAskIcon(false); await Notification.requestPermission().catch(() => {}); }}>
          {tr("Show this count on the app icon")}</button>
      )}
      {note && <span className="tiny muted" role="status">{note}</span>}
    </section>
  );
}
