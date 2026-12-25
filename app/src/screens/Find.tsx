// Search by criteria (colour, country, grape). Your own wines first, then X-Wines, at most 10 at a time.
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { MiniLabel } from "../components/LabelCard";
import { BackIcon } from "../components/Icons";
import { SuggestField } from "../components/Suggest";
import { Spinner, stars } from "../components/bits";
import { useDataset } from "../lib/hooks";
import { search, type WineEntry } from "../lib/searchClient";
import { WINE_COLOURS } from "../lib/types";
import { colourOf } from "../lib/normalize";
import { useCollection } from "./Collection";
import { countryName, locale, tr } from "../lib/i18n";

const MAX = 10;

export function Find() {
  const nav = useNavigate();
  const { ready } = useDataset();
  const items = useCollection();
  const [params, setParams] = useSearchParams();
  const type = params.get("type") ?? "";
  const country = params.get("country") ?? "";
  const grape = params.get("grape") ?? "";
  const [facets, setFacets] = useState<{ countries: string[]; grapes: string[] }>({ countries: [], grapes: [] });
  const [res, setRes] = useState<{ count: number; results: WineEntry[] } | null>(null);
  const [showAnyway, setShowAnyway] = useState(false);
  const any = !!(type || country || grape);

  useEffect(() => {
    if (ready) search.facets().then(setFacets);
  }, [ready]);
  useEffect(() => {
    setShowAnyway(params.get("show") === "1"); // the taste wheel's "Try next" shows wines at once
    if (!ready || !any) return setRes(null);
    let alive = true;
    search.criteria({ type: type || undefined, country: country || undefined, grape: grape || undefined }).then((r) => alive && setRes(r));
    return () => {
      alive = false;
    };
  }, [ready, type, country, grape, any]);

  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    p.delete("show"); // changed by hand: back to "narrow it down" when there are many
    if (v) p.set(k, v);
    else p.delete(k);
    setParams(p, { replace: true });
  };

  const mine = any
    ? (items ?? []).filter((i) =>
        (!type || colourOf(i.w.type) === colourOf(type) || (type === "Fortified" && i.w.type === "Dessert/Port")) &&
        (!country || i.w.country === country) &&
        (!grape || i.w.grapes.some((g) => g.toLowerCase() === grape.toLowerCase())))
    : [];
  const mineKeys = new Set(mine.map((i) => i.w.key));
  const others = (res?.results ?? []).filter((e) => !mineKeys.has(e.key));
  const otherCount = Math.max(0, (res?.count ?? 0) - mine.filter((i) => i.w.source === "xwines").length);
  const tooMany = otherCount > MAX && !showAnyway;

  return (
    <div className="screen">
      <div className="pad top row gap-10" style={{ justifyContent: "space-between" }}>
        <h1 className="display" style={{ fontSize: 32, lineHeight: 1.1 }}>{tr("Find by style")}</h1>
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
      </div>
      <div className="pad stack gap-12" style={{ paddingTop: 16 }}>
        <div className="noscroll row gap-8" style={{ overflowX: "auto" }}>
          {WINE_COLOURS.map((c) => (
            <button key={c} className={`chip ${type === c ? "on" : ""}`} aria-pressed={type === c} onClick={() => set("type", type === c ? "" : c)}
              style={{ height: 38, minHeight: 38, fontSize: 13, flexShrink: 0 }}>{tr(c)}</button>
          ))}
        </div>
        <label className="stack gap-6">
          <span className="label">{tr("Country")}</span>
          <select className="select" value={country} onChange={(e) => set("country", e.target.value)}>
            <option value="">{tr("Any country")}</option>
            {facets.countries.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
          </select>
        </label>
        <SuggestField id="grape" label={tr("Grape")} placeholder={tr("Any grape, e.g. Merlot")} value={grape} options={facets.grapes} onPick={(g) => set("grape", g)} />
      </div>

      {!ready && <div className="pad" style={{ paddingTop: 20 }}><Spinner label={tr("Loading the wine list…")} /></div>}
      {!any && ready && <p className="pad small muted" style={{ paddingTop: 20 }}>{tr("Pick a colour, a country or a grape.")}</p>}

      {mine.length > 0 && (
        <section className="pad stack gap-12" style={{ paddingTop: 24 }}>
          <span className="eyebrow">{tr("Yours")} · {mine.length}</span>
          <div className="grid2">
            {mine.slice(0, showAnyway ? undefined : MAX).map((i) => (
              <Tile key={i.w.key} to={`/wine/${encodeURIComponent(i.w.key)}${i.lastYear !== null ? `?v=${i.lastYear}` : ""}`}
                title={`${i.w.winery} ${i.w.name}`} region={i.w.region} country={i.w.country} wineKey={i.w.key} type={i.w.type} winery={i.w.winery} name={i.w.name}
                sub={i.rating !== null ? stars(i.rating) : tr("Want to try")} gold={i.rating !== null} />
            ))}
          </div>
        </section>
      )}

      {any && res && (
        <section className="pad stack gap-12" style={{ paddingTop: 24, paddingBottom: 32 }}>
          <span className="eyebrow">{tr("From the wine list")} · {otherCount.toLocaleString(locale())}</span>
          {otherCount === 0 && <p className="small muted">{tr("No wines in the list match all of these.")}</p>}
          {tooMany ? (
            <div className="notice stack gap-10">
              <span>{tr("{n} wines match. Add another criterion to narrow it down.", { n: otherCount.toLocaleString(locale()) })}</span>
              <button className="btn link" style={{ height: 32, padding: 0, alignSelf: "flex-start" }} onClick={() => setShowAnyway(true)}>{tr("Show 10 of them anyway")}</button>
            </div>
          ) : (
            <div className="grid2">
              {others.slice(0, MAX).map((e) => (
                <Tile key={e.key} to={`/wine/${encodeURIComponent(e.key)}`} title={`${e.winery} ${e.name}`} region={e.region} country={e.country} wineKey={e.key} type={e.type} winery={e.winery} name={e.name}
                  sub={[tr(e.type), e.grapes.slice(0, 2).join(", ")].filter(Boolean).join(" · ")} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function Tile({ to, title, region, country, sub, gold, wineKey, type, winery, name }: {
  to: string; title: string; region: string; country: string; sub: string; gold?: boolean; wineKey: string; type: string; winery: string; name: string;
}) {
  return (
    <Link to={to} className="stack gap-6" style={{ color: "var(--text)" }}>
      <MiniLabel wineKey={wineKey} type={type} winery={winery} name={name} width="100%" height={150} />
      <span className="tiny muted">{[region, countryName(country)].filter(Boolean).join(", ")}</span>
      <span className="tile-title">{title}</span>
      <span className={`tiny ${gold ? "gold" : "muted"}`} style={{ fontWeight: 500 }}>{sub}</span>
    </Link>
  );
}
