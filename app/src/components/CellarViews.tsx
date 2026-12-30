// Other ways to see the cellar on Home: a list, and the list grouped by country. (The label wall is LabelCard.)
import { drinkTone, TONE_COLOUR } from "./CellarBox";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import type { CollItem } from "../screens/Collection";
import { regionTheme } from "../lib/regions";
import { vintageLabel } from "../lib/types";
import { LabelThumb } from "./LabelCard";
import { Flag } from "./RegionHero";
import { compare, countryName, money, num, plural, regionName, tk, tr } from "../lib/i18n";
import { PinIcon } from "./Icons";

export type HomeView = "labels" | "list" | "country";
export const HOME_VIEWS: { v: HomeView; label: string; icon: ReactElement }[] = [
  { v: "labels", label: tk("Labels"), icon: <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><g fill="currentColor"><rect x="1" y="1" width="4.4" height="6" /><rect x="6.8" y="1" width="4.4" height="6" /><rect x="12.6" y="1" width="4.4" height="6" /><rect x="1" y="10" width="4.4" height="6" /><rect x="6.8" y="10" width="4.4" height="6" /><rect x="12.6" y="10" width="4.4" height="6" /></g></svg> },
  { v: "list", label: tk("List"), icon: <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><g fill="currentColor"><rect x="1" y="2" width="3.4" height="4" /><rect x="6" y="3" width="11" height="2" /><rect x="1" y="7.5" width="3.4" height="4" /><rect x="6" y="8.5" width="11" height="2" /><rect x="1" y="13" width="3.4" height="4" /><rect x="6" y="14" width="11" height="2" /></g></svg> },
  { v: "country", label: tk("By country"), icon: <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="9" cy="9" r="7.2" /><ellipse cx="9" cy="9" rx="3.2" ry="7.2" /><path d="M2 9h14M3.2 5h11.6M3.2 13h11.6" /></g></svg> },
];

export function getHomeView(): HomeView {
  try {
    const v = localStorage.getItem("home-view") as HomeView | null;
    return v && HOME_VIEWS.some((x) => x.v === v) ? v : "list";
  } catch { return "list"; }
}
export function setHomeView(v: HomeView) {
  try { localStorage.setItem("home-view", v); } catch { /* not allowed here */ }
}

/** One wine as a row: small label, name, where from, and the stars, want or bottles. */
/** cellar: bottles first, and "not rated yet" (no stars you didn't give); tasted: your stars first. */
export type RowMode = "cellar" | "tasted" | "want" | "all";

export function WineRow({ item, isNew, mode = "all" }: { item: CollItem; isNew?: boolean; mode?: RowMode }) {
  const { w } = item;
  const year = mode === "cellar" && item.stockYear !== null ? item.stockYear : item.lastYear;
  const where = [regionName(w.region), countryName(w.country)].filter(Boolean).join(", ");
  return (
    <Link to={`/wine/${encodeURIComponent(w.key)}${year !== null ? `?v=${year}` : ""}`} className="wine-row">
      <LabelThumb item={item} size={40} />
      <div className="stack grow" style={{ minWidth: 0, gap: 2 }}>
        <span className="wine-row-title" dir="auto">{isNew && <span className="new-tag">{tr("New")}</span>}<bdi>{w.winery}</bdi></span>
        <span className="wine-row-name" dir="auto"><bdi>{w.name}</bdi></span>
        <span className="tiny muted wine-row-sub">{[where, year !== null ? vintageLabel(year) : "", tr(w.type)].filter(Boolean).join(" · ")}</span>
        {item.bottles > 0 && item.place && <span className="tiny wine-row-sub wine-place" dir="auto"><PinIcon /> <bdi>{item.place}</bdi></span>}
        {(item.price || item.shop) && <span className="tiny muted wine-row-sub" dir="auto">{[item.price ? money(item.price) : "", item.shop].filter(Boolean).join(" · ")}</span>}
      </div>
      <div className="stack" style={{ alignItems: "flex-end", gap: 2, flexShrink: 0 }}>
        {mode === "cellar" ? (
          <>
            <b style={{ color: "var(--green)" }}>×{item.bottles}</b>
            <span className="tiny muted">{item.rating !== null ? tr("you gave it ★ {n}", { n: num(item.rating) }) : tr("not rated yet")}</span>
          </>
        ) : (
          <>
            {item.rating !== null ? <b className="gold">★ {num(item.rating)}</b> : item.want ? <span className="tiny gold" style={{ fontWeight: 600 }}>{tr("Want to try")}</span> : null}
            {item.bottles > 0 && <span className="tiny muted">{mode === "tasted" ? tr("{n} left in cellar", { n: item.bottles }) : tr("×{n} in stock", { n: item.bottles })}</span>}
          </>
        )}
        {item.drinkBy !== null && (() => {
          const tone = drinkTone(undefined, item.drinkBy)!;
          return <span className="tiny" style={{ color: TONE_COLOUR[tone], fontWeight: tone === "ready" ? 400 : 600 }}>{item.drinkByEstimated ? tr("usually by {year}", { year: item.drinkBy }) : tr("drink by {year}", { year: item.drinkBy })}</span>;
        })()}
      </div>
    </Link>
  );
}

export function CellarList({ items, newKey, mode }: { items: CollItem[]; newKey?: string; mode?: RowMode }) {
  return <div className="wine-rows">{items.map((i) => <WineRow key={i.w.key} item={i} isNew={i.w.key === newKey} mode={mode} />)}</div>;
}

/** The list grouped by country, biggest first, each under its flag. */
export function CellarByCountry({ items, newKey, mode }: { items: CollItem[]; newKey?: string; mode?: RowMode }) {
  const groups = new Map<string, CollItem[]>();
  for (const i of items) {
    const c = i.w.country || tk("Somewhere else");
    groups.set(c, [...(groups.get(c) ?? []), i]);
  }
  const sorted = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || compare(countryName(a[0]), countryName(b[0])));
  return (
    <div className="stack gap-22">
      {sorted.map(([country, list]) => (
        <section key={country} className="stack gap-8">
          <h3 className="row gap-8 country-head">
            <Flag t={regionTheme("", country === "Somewhere else" ? "" : country)} w={24} h={16} />
            <span>{country === "Somewhere else" ? tr(country) : countryName(country)}</span><span className="muted tiny" style={{ marginInlineStart: "auto" }}>{plural(list.length, "1 wine", "{n} wines")}</span>
          </h3>
          <CellarList items={list} newKey={newKey} mode={mode} />
        </section>
      ))}
    </div>
  );
}
