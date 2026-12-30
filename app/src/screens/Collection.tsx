// Notes: the tasting journal. Every wine tasted or wanted, newest first, with filters, sort and text search.
import { windowFor } from "../lib/drinkWindow";
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BackIcon, SearchIcon } from "../components/Icons";
import { Sheet } from "../components/Sheet";
import { SkyView } from "../components/SkyView";
import { stampText } from "../components/LabelCard";
import { fmtDate } from "../components/bits";
import { avg, db } from "../lib/db";
import { norm } from "../lib/normalize";
import { hasHebrew, hebrewFor } from "../lib/hebrewNames";
import { COLOUR_DOT } from "../lib/regions";
import { vintageLabel, type StoredWine, type Tasting, type Vintage } from "../lib/types";
import { compare, countryName, grapeName, plural, regionName, tk, tr } from "../lib/i18n";

export interface CollItem {
  w: StoredWine;
  tastings: Tasting[];
  want: boolean;
  /** Bottles owned, all vintages. */
  bottles: number;
  /** The earliest "drink by" year among the vintages you own; null if none is set. */
  drinkBy: number | null;
  /** drinkBy is the usual window for its style (lib/drinkWindow.ts), not a year you set. */
  drinkByEstimated: boolean;
  /** Price a bottle and where from: the bottles you own first, else where you saw it (want list). */
  price: number | null;
  shop: string;
  /** Bottles owned × their price, for the vintages with a price. */
  value: number;
  rating: number | null;
  lastYear: number | null;
  /** The newest vintage you have bottles of; null with none. */
  stockYear: number | null;
  /** Where its bottles are kept ("Wine fridge", or two places joined), "" when not said. */
  place: string;
  last: string; // latest activity, for sorting
}

function priceOf(vs: Vintage[]): Pick<CollItem, "price" | "shop" | "value"> {
  const owned = vs.filter((v) => (v.bottles ?? 0) > 0);
  const pick = [...owned, ...vs].find((v) => v.price || v.shop); // vs is newest first
  return { price: pick?.price ?? null, shop: pick?.shop ?? "", value: owned.reduce((n, v) => n + (v.bottles ?? 0) * (v.price ?? 0), 0) };
}

export function useCollection(): CollItem[] | undefined {
  return useLiveQuery(async () => {
    const [wines, tastings, vintages] = await Promise.all([db.wines.toArray(), db.tastings.toArray(), db.vintages.toArray()]);
    const byWine = new Map<string, Tasting[]>();
    for (const t of tastings) byWine.set(t.wineKey, [...(byWine.get(t.wineKey) ?? []), t]);
    const wants = new Set(vintages.filter((v) => v.want).map((v) => v.wineKey));
    const stock = new Map<string, number>();
    const drinkBy = new Map<string, { to: number; estimated: boolean }>();
    const wineOf = new Map(wines.map((w) => [w.key, w]));
    for (const v of vintages) {
      if ((v.bottles ?? 0) <= 0) continue;
      stock.set(v.wineKey, (stock.get(v.wineKey) ?? 0) + v.bottles!);
      const w = wineOf.get(v.wineKey);
      const win = w ? windowFor(w, v) : null;
      const had = drinkBy.get(v.wineKey);
      if (win?.to && (!had || win.to < had.to)) drinkBy.set(v.wineKey, { to: win.to, estimated: win.estimated });
    }
    return wines
      .filter((w) => byWine.has(w.key) || wants.has(w.key) || stock.has(w.key))
      .map((w) => {
        const ts = (byWine.get(w.key) ?? []).sort((a, b) => b.date.localeCompare(a.date));
        const vs = vintages.filter((v) => v.wineKey === w.key).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        return {
          ...priceOf(vs),
          w, tastings: ts, want: wants.has(w.key), bottles: stock.get(w.key) ?? 0, drinkBy: drinkBy.get(w.key)?.to ?? null, drinkByEstimated: drinkBy.get(w.key)?.estimated ?? false, rating: avg(ts.map((t) => t.rating)),
          lastYear: ts[0]?.year ?? vs[0]?.year ?? null,
          stockYear: vs.filter((v) => (v.bottles ?? 0) > 0).sort((a, b) => b.year - a.year)[0]?.year ?? null,
          place: [...new Set(vs.filter((v) => (v.bottles ?? 0) > 0 && v.place).map((v) => v.place!))].join(", "),
          last: [ts[0]?.date ?? "", vs[0]?.updatedAt ?? "", w.createdAt].sort().reverse()[0],
        };
      });
  }, []);
}

const SORT_NAMES: Record<string, string> = { recent: tk("Recent"), rating: tk("Rating"), name: tk("Name") };
const COLOURS = [tk("All"), tk("Red"), tk("White"), tk("Rosé"), tk("Orange"), tk("Sparkling"), tk("Dessert"), tk("Fortified")];
const matchesColour = (type: string, c: string) =>
  c === "All" || type === c || (c === "Fortified" && type === "Dessert/Port") || (c === "Dessert" && type === "Dessert/Port");

export function Collection() {
  const nav = useNavigate();
  const items = useCollection();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [filtering, setFiltering] = useState(false);
  const colour = params.get("colour") ?? "All";
  const country = params.get("country") ?? "";
  const grape = params.get("grape") ?? "";
  const status = params.get("status") ?? "";
  const region = params.get("region") ?? "";
  const sort = params.get("sort") ?? "recent";
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  const all = items ?? [];
  const countries = useMemo(() => [...new Set(all.map((i) => i.w.country).filter(Boolean))].sort((a, b) => compare(countryName(a), countryName(b))), [all]);
  const grapes = useMemo(() => [...new Set(all.flatMap((i) => i.w.grapes))].sort(), [all]);
  const regions = new Set(all.map((i) => `${i.w.region}|${i.w.country}`));

  const qn = norm(q);
  const shown = all
    .filter((i) => matchesColour(i.w.type, colour))
    .filter((i) => !country || i.w.country === country)
    .filter((i) => !grape || i.w.grapes.includes(grape))
    .filter((i) => !region || `${i.w.region}|${i.w.country}` === region)
    .filter((i) => !status || (status === "tasted" ? i.tastings.length > 0 : status === "want" ? i.want : status === "stock" ? i.bottles > 0 : i.tastings.some((t) => !t.complete)))
    .filter((i) => !qn || norm([i.w.winery, i.w.name, i.w.region, i.w.country, countryName(i.w.country), tr(i.w.type), i.w.grapes.join(" "), i.w.grapes.map(grapeName).join(" "), i.shop,
      ...(hasHebrew(q) ? [...i.w.grapes.flatMap(hebrewFor), ...hebrewFor(i.w.region), ...hebrewFor(i.w.winery)] : []),
      ...i.tastings.flatMap((t) => [t.place, t.people, t.food, t.occasion, t.notes, t.aromas.join(" "), t.aromas.map((a) => tr(a)).join(" "), t.aromaOther])].join(" ")).includes(qn))
    .sort((a, b) => sort === "rating" ? (b.rating ?? -1) - (a.rating ?? -1) : sort === "name" ? compare(`${a.w.winery} ${a.w.name}`, `${b.w.winery} ${b.w.name}`) : b.last.localeCompare(a.last));
  const STATUS_NAMES: Record<string, string> = { tasted: tk("Tasted"), want: tk("Want to try"), stock: tk("In my cellar"), unfinished: tk("To finish") };
  const active: [string, string][] = [
    colour !== "All" ? ["colour", tr(colour)] : null, country ? ["country", countryName(country)] : null, grape ? ["grape", grape] : null,
    status ? ["status", tr(STATUS_NAMES[status] ?? status)] : null, region ? ["region", region.split("|")[0] || region.split("|")[1]] : null,
  ].filter((x): x is [string, string] => !!x);
  const activeCount = active.length;
  const unfinished = all.filter((i) => i.tastings.some((t) => !t.complete)).length;
  // Two ways to look at your tastings: the sky (the default) or the list with search and filters.
  const [view, setViewState] = useState<"sky" | "list">(() => { try { return localStorage.getItem("tastingsView") === "sky" ? "sky" : "list"; } catch { return "list"; } });
  const setView = (v: "sky" | "list") => { setViewState(v); try { localStorage.setItem("tastingsView", v); } catch { /* not allowed here */ } };

  const switcher = (
    <div className="glass-modes" role="group" aria-label={tr("View")}>
      {([["list", tk("List")], ["sky", tk("Sky")]] as const).map(([v, label]) => (
        <button key={v} aria-pressed={view === v} className={view === v ? "on" : ""} onClick={() => setView(v)}>{tr(label)}</button>
      ))}
    </div>
  );
  const head = (
    <div className="pad top stack gap-12">
      <div className="screen-head">
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/wines"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
        <h1 className="display" style={{ fontSize: 32, lineHeight: 1.05 }}>{tr("Tasting notes")}</h1>
      </div>
      <span className="mono small muted">{[plural(all.length, "1 wine", "{n} wines"), plural(countries.length, "1 country", "{n} countries"), plural(regions.size, "1 region", "{n} regions")].join(" · ")}</span>
      {switcher}
    </div>
  );
  // The sky fills the screen: just the switch above it; its title and the explanation are inside it.
  if (view === "sky") {
    return (
      <div className="screen with-nav">
        <h1 className="sr-only">{tr("Tasting notes")}</h1>
        <div className="pad top screen-head" style={{ paddingTop: "calc(12px + env(safe-area-inset-top))", alignItems: "center" }}>
          <button onClick={() => (history.length > 1 ? nav(-1) : nav("/wines"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
          <div>{switcher}</div>
        </div>
        {items && <SkyView items={all} />}
      </div>
    );
  }

  return (
    <div className="screen with-nav">
      {head}
      <div className="pad" style={{ paddingTop: 16 }}>
        <label htmlFor="cq" className="sr-only">{tr("Search your collection")}</label>
        <div className="field" style={{ height: 46 }}>
          <span className="muted row"><SearchIcon s={18} /></span>
          <input id="cq" placeholder={tr("Name, place, people, food…")} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="row gap-8" style={{ padding: "12px 20px 0", flexWrap: "wrap" }}>
        <button className={`chip ${activeCount ? "on" : ""}`} onClick={() => setFiltering(true)} style={{ minHeight: 40 }}>{tr("Filter")}{activeCount ? ` · ${activeCount}` : ""}
        </button>
        <button className="chip" onClick={() => setFiltering(true)} style={{ minHeight: 40 }}>{tr("Sort:")}{" "}{tr(SORT_NAMES[sort] ?? "Recent")}</button>
        {active.map(([k, label]) => (
          <button key={k} className="chip" style={{ minHeight: 40, background: "var(--gold-bg)" }} onClick={() => set(k, "")} aria-label={tr("Remove filter {name}", { name: label })}>{label} ✕</button>
        ))}
      </div>
      {filtering && (
        <Sheet title={tr("Filter and sort")} onClose={() => setFiltering(false)}>
          <div className="stack gap-8">
            <span className="caps">{tr("Colour")}</span>
            <div className="chips">
              {COLOURS.map((c) => (
                <button key={c} className={`chip ${colour === c ? "on" : ""}`} aria-pressed={colour === c} onClick={() => set("colour", c === "All" ? "" : c)}>
                  <span style={{ width: 10, height: 10, borderRadius: 999, background: c === "All" ? "#5E5650" : COLOUR_DOT[c] }} />{tr(c)}
                </button>
              ))}
            </div>
          </div>
          {[
            { k: "country", label: tk("Country"), opts: countries.map((c) => [c, countryName(c)]) },
            { k: "grape", label: tk("Grape"), opts: grapes.map((g) => [g, grapeName(g)]) },
            { k: "status", label: tk("Show"), opts: [["tasted", tk("Tasted")], ["want", tk("Want to try")], ["stock", tk("In my cellar")], ["unfinished", tk("To finish")]] },
            { k: "sort", label: tk("Sort"), opts: [["recent", tk("Recent")], ["rating", tk("Rating")], ["name", tk("Name")]] },
          ].map(({ k, label, opts }) => (
            <label key={k} className="stack gap-6">
              <span className="caps">{tr(label)}</span>
              <select aria-label={tr(label)} className="select" value={params.get(k) ?? (k === "sort" ? "recent" : "")} onChange={(e) => set(k, e.target.value)}>
                {k !== "sort" && <option value="">{tr("Any")}</option>}
                {opts.map(([v, l]) => <option key={v} value={v}>{k === "grape" || k === "country" ? l : tr(l)}</option>)}
              </select>
            </label>
          ))}
          <div className="row gap-10">
            {activeCount > 0 && <button className="btn" style={{ flex: 1 }} onClick={() => { setParams(new URLSearchParams(sort !== "recent" ? { sort } : {}), { replace: true }); }}>{tr("Clear filters")}</button>}
            <button className="btn primary" style={{ flex: 1.4 }} onClick={() => setFiltering(false)}>{plural(shown.length, "Show 1 wine", "Show {n} wines")}</button>
          </div>
        </Sheet>
      )}

      {unfinished > 0 && status !== "unfinished" && (
        <button className="notice" style={{ margin: "14px 20px 0", textAlign: "start", border: 0 }} onClick={() => set("status", "unfinished")}>
          <span className="gold">{plural(unfinished, "1 tasting to finish", "{n} tastings to finish")}</span>
        </button>
      )}

      {items && all.length === 0 && (
        <p className="pad muted small" style={{ paddingTop: 24 }}>{tr("No notes yet. Search or scan a wine, then tap “Tasting it now” or “Want to try”. You can also add wines you remember: type a name on the Cellar tab.")}</p>
      )}
      {items && all.length > 0 && shown.length === 0 && <p className="pad muted small" style={{ paddingTop: 24 }}>{tr("No wines match these filters.")}</p>}
      {all.some((i) => i.tastings.length) && <Link to="/profile" className="pad small" style={{ display: "block", paddingTop: 14 }}>{tr("Your taste profile: favourite grapes, regions and styles ›")}</Link>}

      <div className="stack" style={{ padding: "10px 20px 24px" }}>
        {shown.map((i) => {
          const t = i.tastings[0];
          const note = t?.notes?.trim() || (t?.aromas.length ? t.aromas.slice(0, 3).map((a) => tr(a)).join(", ").toLowerCase() : "");
          return (
            <Link key={i.w.key} to={`/wine/${encodeURIComponent(i.w.key)}${i.lastYear !== null ? `?v=${i.lastYear}` : ""}`}
              className="row gap-12" style={{ color: "var(--text)", alignItems: "flex-start", padding: "14px 0", borderBottom: "1px solid var(--border)" }}>
              <div className="stack gap-2 mono" style={{ width: 54, flexShrink: 0, fontSize: 11, color: "var(--muted)" }}>
                <span>{t ? fmtDate(t.date, false) : tr("to try")}</span>
                <span style={{ fontSize: 18, color: "var(--text)" }}>{i.lastYear !== null ? vintageLabel(i.lastYear) : ""}</span>
              </div>
              <div className="grow stack gap-2">
                <span className="serif" style={{ fontSize: 18, lineHeight: 1.2 }}>{i.w.name}</span>
                <span className="tiny muted">{[i.w.winery, regionName(i.w.region) || countryName(i.w.country)].filter(Boolean).join(" · ")}</span>
                {note && <span className="hand" style={{ fontSize: 21, lineHeight: 1.1, color: "var(--gold)" }}>“{note.length > 90 ? `${note.slice(0, 88)}…` : note}”</span>}
              </div>
              {i.rating !== null ? <span className="stamp" style={{ color: "var(--gold)" }} aria-label={tr("Rated {n}", { n: i.rating })}>{stampText(i.rating)}</span>
                : <span className="stamp" style={{ color: "var(--muted)", fontSize: 9 }} aria-label={tr("Want to try")}>{tr("try")}</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
