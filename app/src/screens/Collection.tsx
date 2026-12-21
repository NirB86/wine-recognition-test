// The personal collection: every wine tasted or wanted, with filters, sort and text search.
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { RegionHero } from "../components/RegionHero";
import { SearchIcon } from "../components/Icons";
import { stars } from "../components/bits";
import { avg, db } from "../lib/db";
import { norm } from "../lib/normalize";
import { COLOUR_DOT } from "../lib/regions";
import { vintageLabel, type StoredWine, type Tasting } from "../lib/types";

export interface CollItem {
  w: StoredWine;
  tastings: Tasting[];
  want: boolean;
  rating: number | null;
  lastYear: number | null;
  last: string; // latest activity, for sorting
}

export function useCollection(): CollItem[] | undefined {
  return useLiveQuery(async () => {
    const [wines, tastings, vintages] = await Promise.all([db.wines.toArray(), db.tastings.toArray(), db.vintages.toArray()]);
    const byWine = new Map<string, Tasting[]>();
    for (const t of tastings) byWine.set(t.wineKey, [...(byWine.get(t.wineKey) ?? []), t]);
    const wants = new Set(vintages.filter((v) => v.want).map((v) => v.wineKey));
    return wines
      .filter((w) => byWine.has(w.key) || wants.has(w.key))
      .map((w) => {
        const ts = (byWine.get(w.key) ?? []).sort((a, b) => b.date.localeCompare(a.date));
        const vs = vintages.filter((v) => v.wineKey === w.key).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        return {
          w, tastings: ts, want: wants.has(w.key), rating: avg(ts.map((t) => t.rating)),
          lastYear: ts[0]?.year ?? vs[0]?.year ?? null,
          last: [ts[0]?.date ?? "", vs[0]?.updatedAt ?? "", w.createdAt].sort().reverse()[0],
        };
      });
  }, []);
}

const COLOURS = ["All", "Red", "White", "Rosé", "Orange", "Sparkling", "Dessert", "Fortified"];
const matchesColour = (type: string, c: string) =>
  c === "All" || type === c || (c === "Fortified" && type === "Dessert/Port") || (c === "Dessert" && type === "Dessert/Port");

export function Collection() {
  const items = useCollection();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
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
  const countries = useMemo(() => [...new Set(all.map((i) => i.w.country).filter(Boolean))].sort(), [all]);
  const grapes = useMemo(() => [...new Set(all.flatMap((i) => i.w.grapes))].sort(), [all]);
  const regions = new Set(all.map((i) => `${i.w.region}|${i.w.country}`));

  const qn = norm(q);
  const shown = all
    .filter((i) => matchesColour(i.w.type, colour))
    .filter((i) => !country || i.w.country === country)
    .filter((i) => !grape || i.w.grapes.includes(grape))
    .filter((i) => !region || `${i.w.region}|${i.w.country}` === region)
    .filter((i) => !status || (status === "tasted" ? i.tastings.length > 0 : status === "want" ? i.want : i.tastings.some((t) => !t.complete)))
    .filter((i) => !qn || norm([i.w.winery, i.w.name, i.w.region, i.w.country, i.w.grapes.join(" "),
      ...i.tastings.flatMap((t) => [t.place, t.people, t.food, t.occasion, t.notes, t.aromas.join(" "), t.aromaOther])].join(" ")).includes(qn))
    .sort((a, b) => sort === "rating" ? (b.rating ?? -1) - (a.rating ?? -1) : sort === "name" ? `${a.w.winery} ${a.w.name}`.localeCompare(`${b.w.winery} ${b.w.name}`) : b.last.localeCompare(a.last));
  const unfinished = all.filter((i) => i.tastings.some((t) => !t.complete)).length;

  return (
    <div className="screen with-nav">
      <div className="pad top stack gap-4">
        <h1 className="display" style={{ fontSize: 38, lineHeight: 1.05 }}>My collection</h1>
        <span className="small muted">{all.length} wines · {countries.length} countries · {regions.size} regions</span>
      </div>
      <div className="pad" style={{ paddingTop: 16 }}>
        <label htmlFor="cq" className="sr-only">Search your collection</label>
        <div className="field" style={{ height: 46, background: "var(--surface)", borderWidth: 1 }}>
          <span className="muted row"><SearchIcon s={18} /></span>
          <input id="cq" placeholder="Name, place, people, food…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="noscroll row gap-8" style={{ overflowX: "auto", padding: "14px 20px 0" }}>
        {COLOURS.map((c) => (
          <button key={c} className={`chip ${colour === c ? "on" : ""}`} aria-pressed={colour === c} onClick={() => set("colour", c === "All" ? "" : c)}
            style={{ fontSize: 13, fontWeight: 600, height: 38, minHeight: 38, flexShrink: 0, background: colour === c ? undefined : "transparent" }}>
            <span style={{ width: 10, height: 10, borderRadius: 999, background: c === "All" ? "#B5A7A0" : COLOUR_DOT[c] }} />{c}
          </button>
        ))}
      </div>
      <div className="noscroll row gap-8" style={{ overflowX: "auto", padding: "10px 20px 0" }}>
        {[
          { k: "country", label: "Country", opts: countries.map((c) => [c, c]) },
          { k: "grape", label: "Grape", opts: grapes.map((g) => [g, g]) },
          { k: "status", label: "Tasted / Want", opts: [["tasted", "Tasted"], ["want", "Want to try"], ["unfinished", "Finish later"]] },
          { k: "sort", label: "Sort", opts: [["recent", "Recent"], ["rating", "Rating"], ["name", "Name"]] },
        ].map(({ k, label, opts }) => (
          <select key={k} aria-label={label} className="select" value={params.get(k) ?? (k === "sort" ? "recent" : "")} onChange={(e) => set(k, e.target.value)}
            style={{ width: "auto", height: 36, fontSize: 13, background: params.get(k) && k !== "sort" ? "var(--gold-bg)" : "transparent", flexShrink: 0 }}>
            {k !== "sort" && <option value="">{label} ▾</option>}
            {opts.map(([v, l]) => <option key={v} value={v}>{k === "sort" ? `Sort: ${l}` : l}</option>)}
          </select>
        ))}
        {region && <button className="chip on" style={{ height: 36, minHeight: 36, fontSize: 13, flexShrink: 0 }} onClick={() => set("region", "")}>{region.split("|")[0] || region.split("|")[1]} ✕</button>}
      </div>

      {unfinished > 0 && status !== "unfinished" && (
        <button className="notice" style={{ margin: "14px 20px 0", textAlign: "left", border: 0 }} onClick={() => set("status", "unfinished")}>
          <span className="gold">{unfinished} tasting{unfinished > 1 ? "s" : ""} to finish</span>
        </button>
      )}

      {items && all.length === 0 && (
        <p className="pad muted small" style={{ paddingTop: 24 }}>
          Your collection is empty. Search or scan a wine, then <b>Tasting it now</b> or <b>Want to try</b>. You can also add wines you remember: type a name on the Search tab.
        </p>
      )}
      {items && all.length > 0 && shown.length === 0 && <p className="pad muted small" style={{ paddingTop: 24 }}>No wines match these filters.</p>}

      <div className="grid2" style={{ padding: "18px 20px 24px" }}>
        {shown.map((i) => (
          <Link key={i.w.key} to={`/wine/${encodeURIComponent(i.w.key)}/details${i.lastYear !== null ? `?v=${i.lastYear}` : ""}`} className="stack gap-6" style={{ color: "var(--text)" }}>
            <RegionHero region={i.w.region} country={i.w.country} size="tile" height={150} radius={14} />
            <span className="tile-title">{i.w.winery} {i.w.name}{i.lastYear ? ` ${vintageLabel(i.lastYear)}` : ""}</span>
            {i.rating !== null ? <span className="tiny gold" style={{ fontWeight: 600 }}>{stars(i.rating)}</span> : <span className="tiny muted" style={{ fontWeight: 500 }}>Want to try</span>}
          </Link>
        ))}
      </div>
    </div>
  );
}
