// The answer to "Have I tasted it?": this vintage / another vintage / new to you.
import { EstimateNote } from "../components/EstimateNote";
import { FriendsOnWine } from "../components/FriendsBits";
import { serveLine } from "../components/ServeGuide";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { RegionHero } from "../components/RegionHero";
import { BackIcon, BookmarkIcon, CheckIcon, ChevronIcon, StarIcon } from "../components/Icons";
import { Spinner, fmtDate, stars } from "../components/bits";
import { VintagePicker } from "./Scan";
import { avg, db, ensureVintage, ensureWine } from "../lib/db";
import { useTastings, useWine, type AnyWine } from "../lib/hooks";
import { norm } from "../lib/normalize";
import { ratingWord, vintageLabel, type Tasting } from "../lib/types";
import type { WineEntry } from "../lib/searchClient";
import { countryName, pct, plural, tk, tr } from "../lib/i18n";

export function wineSubtitle(w: AnyWine) {
  return [w.type && tr(w.type), w.grapes?.slice(0, 2).join(", ")].filter(Boolean).join(" · ");
}

export function TastingLine({ t, showYear }: { t: Tasting; showYear?: boolean }) {
  return (
    <div className="stack gap-4" style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>
          {showYear && <span className="vintage-pill" style={{ marginInlineEnd: 8, padding: "2px 7px", fontSize: 12 }}>{vintageLabel(t.year)}</span>}
          {fmtDate(t.date)}{t.place ? ` · ${t.place}` : ""}
        </span>
        <span className="gold" style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>{stars(t.rating)}</span>
      </div>
      {t.notes && <p dir="auto" style={{ fontSize: 14, color: "var(--soft)" }}>“{t.notes}”</p>}
      {!t.complete && <span className="tiny gold">{tr("Finish later")}</span>}
    </div>
  );
}

/** Wines in the collection close to this one: same winery, then same grape and colour. */
function useCloseToKnown(w: AnyWine | null) {
  return useLiveQuery(async () => {
    if (!w) return [];
    const [wines, tastings] = await Promise.all([db.wines.toArray(), db.tastings.toArray()]);
    const rated = new Map<string, number[]>();
    for (const t of tastings) rated.set(t.wineKey, [...(rated.get(t.wineKey) ?? []), t.rating]);
    const g = new Set((w.grapes ?? []).map(norm));
    return wines
      .filter((x) => x.key !== w.key && rated.has(x.key))
      .map((x) => {
        const sameWinery = norm(x.winery) === norm(w.winery);
        const sameGrape = x.grapes.some((y) => g.has(norm(y))) && x.type === w.type;
        const reason = sameWinery && sameGrape ? tk("Same winery, same grape") : sameWinery ? tk("Same winery") : sameGrape ? (x.region === w.region ? tk("Same grape and region") : tk("Same grape")) : "";
        return { x, reason, rating: avg(rated.get(x.key)!), rank: (sameWinery ? 2 : 0) + (sameGrape ? 1 : 0) + (x.region === w.region ? 0.5 : 0) };
      })
      .filter((r) => r.reason)
      .sort((a, b) => b.rank - a.rank || (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, 2);
  }, [w?.key]);
}

export function Result() {
  const { key: rawKey } = useParams();
  const key = rawKey ? decodeURIComponent(rawKey) : undefined;
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const { wine: w, loading } = useWine(key);
  const tastings = useTastings(key);
  const vintages = useLiveQuery(() => (key ? db.vintages.where("wineKey").equals(key).toArray() : []), [key]) ?? [];
  const close = useCloseToKnown(w);
  const [changing, setChanging] = useState(false);

  const vParam = params.get("v");
  const year = vParam === null ? null : Number(vParam);

  if (loading) return <div className="screen pad top"><Spinner label={tr("Loading…")} /></div>;
  if (!w || !key) return <div className="screen pad top stack gap-12"><p>{tr("Wine not found.")}</p><Link to="/">{tr("Back to search")}</Link></div>;

  const known = [...new Set([...tastings.map((t) => t.year), ...vintages.map((v) => v.year)])];
  const setYear = (y: number) => {
    setParams({ v: String(y) }, { replace: true });
    setChanging(false);
  };
  // The vintage is optional: with none picked, the screen speaks of the wine as a whole, and the
  // actions are there at once (the tasting form asks for the vintage, and "not sure" is fine).
  const askYear = changing;
  const anyYear = year === null;
  const thisV = anyYear ? tastings : tastings.filter((t) => t.year === year);
  const otherV = anyYear ? [] : tastings.filter((t) => t.year !== year);
  const vq = anyYear ? "" : `?v=${year}`;
  const want = vintages.find((v) => v.year === (year ?? 0))?.want ?? false;
  const owned = vintages.reduce((n, v) => n + (v.bottles ?? 0), 0);
  const ownedHere = vintages.find((v) => v.year === year)?.bottles ?? 0;
  const body = (w as WineEntry).body;
  const facts = [
    [tk("Grape"), w.grapes?.length ? w.grapes.slice(0, 2).join(", ") : ""],
    [tk("Style"), [body && tr(body), w.type && tr(w.type)].filter(Boolean).join(" · ")],
    [tk("Alcohol"), w.abv ? pct(w.abv) : ""],
  ].filter(([, v]) => v);
  const otherYears = [...new Set(otherV.map((t) => t.year))];

  async function toggleWant() {
    if (!w) return;
    await ensureWine(w);
    await ensureVintage(w.key, year ?? 0, { want: !want });
  }

  return (
    <div className="screen">
      <div style={{ position: "relative" }}>
        <RegionHero region={w.region} country={w.country} height={170} />
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}
          style={{ position: "absolute", top: "calc(16px + env(safe-area-inset-top))", insetInlineEnd: 16 }}><BackIcon /></button>
      </div>

      <div className="stack gap-16 grow" style={{ padding: "18px 20px 24px" }}>
        {params.get("barcode") === "saved" && <div className="notice small" role="status">{tr("Barcode saved: next time, scan the barcode to find this wine.")}</div>}
        <div className="stack gap-6">
          <h1 className="serif" style={{ fontSize: 28, lineHeight: 1.1 }}>{w.winery} {w.name}</h1>
          <div className="row gap-10">
            {year !== null && <span className="vintage-pill">{vintageLabel(year)}</span>}
            <span className="small muted ellipsis grow">{wineSubtitle(w)}</span>
            {!changing && (
              <button className="btn link" style={{ height: "auto", fontSize: 13, padding: 0 }} onClick={() => setChanging(true)}>{anyYear ? tr("Set vintage") : tr("Change vintage")}</button>
            )}
          </div>
          {w.source === "private" && <span className="tiny muted">{tr("Private wine (added by you)")}</span>}
        </div>

        {facts.length > 0 && (
          <div className="facts-row">
            {facts.map(([k, v]) => <div key={k} className="stack gap-2"><span className="caps">{tr(k)}</span><span className="small" style={{ fontWeight: 600 }}>{v}</span></div>)}
          </div>
        )}
        <EstimateNote e={w.estimated} />

        {!askYear && owned > 0 && (
          <div className="notice small">
            🍷 {ownedHere ? tr("You have {bottles} of {year} in your cellar.", { bottles: plural(ownedHere, "1 bottle", "{n} bottles"), year: vintageLabel(year!) }) : anyYear ? tr("You have {bottles} in your cellar.", { bottles: plural(owned, "1 bottle", "{n} bottles") }) : tr("You have {bottles} of other vintages in your cellar.", { bottles: plural(owned, "1 bottle", "{n} bottles") })}
          </div>
        )}

        {!askYear && (
          <Link to={`/wine/${encodeURIComponent(key)}/details${vq}#serve`} className="serve-strip">
            <span className="caps" style={{ color: "var(--gold)" }}>{tr("How to serve")}</span>
            <span className="small">{serveLine({ type: w.type, grapes: w.grapes ?? [], body: (w as { body?: string }).body, acidity: (w as { acidity?: string }).acidity, food: (w as { food?: string[] }).food, abv: w.abv, year, name: w.name, region: w.region })}</span>
            <span className="tiny" style={{ color: "var(--gold)" }}>{tr("Glass, when to drink, what to avoid ›")}</span>
          </Link>
        )}

        {askYear && (
          <div className="card">
            <VintagePicker value={year} onChange={setYear} years={[...known, ...(w.vintages ?? [])]} label={tr("Which vintage is it?")} />
          </div>
        )}

        {!askYear && thisV.length > 0 && (
          <div className="card stack gap-12" style={{ border: "1.5px solid var(--green)", borderRadius: 0 }}>
            <div className="row gap-10">
              <span style={{ width: 32, height: 32, borderRadius: 999, background: "var(--green)", color: "var(--bg)", display: "grid", placeItems: "center", flexShrink: 0 }}><CheckIcon /></span>
              <div className="stack">
                <span style={{ fontSize: 17, fontWeight: 600 }}>{anyYear ? tr("You've tasted it") : tr("You've tasted this vintage")}</span>
                <span className="small muted">{plural(thisV.length, "1 tasting", "{n} tastings")} · {thisV.length > 1 ? `${tr("average")} ` : ""}{stars(avg(thisV.map((t) => t.rating)))} {tr(ratingWord(avg(thisV.map((t) => t.rating))))}</span>
              </div>
            </div>
            {thisV.slice(0, 3).map((t) => <TastingLine key={t.id} t={t} showYear={anyYear} />)}
          </div>
        )}

        {!askYear && thisV.length === 0 && otherV.length > 0 && (
          <div className="card stack gap-12" style={{ border: "1.5px solid var(--gold)", borderRadius: 0 }}>
            <div className="row gap-10">
              <span style={{ width: 32, height: 32, borderRadius: 999, background: "var(--gold)", color: "var(--bg)", display: "grid", placeItems: "center", flexShrink: 0 }}><CheckIcon /></span>
              <div className="stack">
                <span style={{ fontSize: 17, fontWeight: 600 }}>{tr("You've tasted another vintage")}</span>
                <span className="small muted">{tr("Not {year} yet", { year: vintageLabel(year!) })} · {otherYears.map(vintageLabel).join(", ")} · {tr("average")} {stars(avg(otherV.map((t) => t.rating)))}</span>
              </div>
            </div>
            {otherV.slice(0, 3).map((t) => <TastingLine key={t.id} t={t} showYear />)}
          </div>
        )}

        {!askYear && tastings.length === 0 && (
          <div className="card stack gap-12" style={{ border: "1.5px dashed var(--dashed)", borderRadius: 0 }}>
            <div className="row gap-10">
              <span style={{ width: 32, height: 32, borderRadius: 999, background: "var(--gold)", color: "var(--bg)", display: "grid", placeItems: "center", flexShrink: 0 }}><StarIcon /></span>
              <div className="stack">
                <span style={{ fontSize: 17, fontWeight: 600 }}>{tr("New to you")}</span>
                <span className="small muted">{tr("No vintage of this wine in your collection")}</span>
              </div>
            </div>
            {!!close?.length && (
              <div className="stack gap-6" style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                <span className="caps">{tr("Close to what you know")}</span>
                {close.map(({ x, reason, rating }) => (
                  <div key={x.key} className="stack gap-4">
                    <Link to={`/wine/${encodeURIComponent(x.key)}/details`} className="row" style={{ justifyContent: "space-between", color: "var(--text)", gap: 10 }}>
                      <span style={{ fontSize: 14 }}>{x.winery} {x.name}</span>
                      <span className="gold" style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>{stars(rating)}</span>
                    </Link>
                    <span className="tiny muted">{tr(reason)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!askYear && thisV.length > 0 && otherV.length > 0 && (
          <div className="row notice" style={{ justifyContent: "space-between" }}>
            <span className="small muted">{otherYears.length > 1 ? tr("Other vintages") : tr("Other vintage")}: <b style={{ color: "var(--text)" }}>{otherYears.map(vintageLabel).join(", ")}</b> · {fmtDate(otherV[0].date)}</span>
            <span className="gold" style={{ fontSize: 14, fontWeight: 600 }}>{stars(avg(otherV.map((t) => t.rating)))}</span>
          </div>
        )}

        <FriendsOnWine wineKey={key} />

        {!askYear && (
          <Link to={`/wine/${encodeURIComponent(key)}/details${vq}`} className="row notice" style={{ justifyContent: "space-between", color: "var(--text)" }}>
            <span style={{ fontSize: 14 }}>{tastings.length ? tr("Wine page: {place}, food, bottles, all tastings", { place: w.region || countryName(w.country) || tr("region") }) : tr("Wine page: {place}, food, bottles", { place: w.region || countryName(w.country) || tr("region") })}</span>
            <span className="gold row"><ChevronIcon /></span>
          </Link>
        )}

        {!askYear && (
          <div className="spacer row gap-10" style={{ paddingTop: 8 }}>
            {tastings.length === 0 ? (
              <button className="btn" style={{ flex: 1, ...(want ? { borderColor: "var(--gold)", color: "var(--gold)" } : {}) }} onClick={toggleWant} aria-pressed={want}>
                <BookmarkIcon filled={want} /><span style={{ whiteSpace: "nowrap" }}>{want ? tr("On my list") : tr("Want to try")}</span>
              </button>
            ) : (
              <Link to={`/wine/${encodeURIComponent(key)}/details${vq}`} className="btn" style={{ flex: 1 }}>{tr("Wine page")}</Link>
            )}
            <Link to={`/wine/${encodeURIComponent(key)}/taste${vq}`} className="btn primary" style={{ flex: 1.4 }}>
              {tastings.length === 0 ? tr("Tasting it now") : tr("Add a tasting")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
