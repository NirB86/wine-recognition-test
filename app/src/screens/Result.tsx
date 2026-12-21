// The answer to "Have I tasted it?": this vintage / another vintage / new to you.
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { RegionHero } from "../components/RegionHero";
import { BookmarkIcon, CheckIcon, ChevronIcon, CloseIcon, StarIcon } from "../components/Icons";
import { Spinner, fmtDate, stars } from "../components/bits";
import { VintagePicker } from "./Scan";
import { avg, db, ensureVintage, ensureWine } from "../lib/db";
import { useTastings, useWine, type AnyWine } from "../lib/hooks";
import { norm } from "../lib/normalize";
import { vintageLabel, type Tasting } from "../lib/types";

export function wineSubtitle(w: AnyWine) {
  return [w.type, w.grapes?.slice(0, 2).join(", ")].filter(Boolean).join(" · ");
}

export function TastingLine({ t, showYear }: { t: Tasting; showYear?: boolean }) {
  return (
    <div className="stack gap-4" style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>
          {showYear && <span className="vintage-pill" style={{ marginRight: 8, padding: "2px 7px", fontSize: 12 }}>{vintageLabel(t.year)}</span>}
          {fmtDate(t.date)}{t.place ? ` · ${t.place}` : ""}
        </span>
        <span className="gold" style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>{stars(t.rating)}</span>
      </div>
      {t.notes && <p style={{ fontSize: 14, color: "var(--soft)" }}>"{t.notes}"</p>}
      {!t.complete && <span className="tiny gold">Finish later</span>}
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
        const reason = sameWinery && sameGrape ? "Same winery, same grape" : sameWinery ? "Same winery" : sameGrape ? (x.region === w.region ? "Same grape and region" : "Same grape") : "";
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

  if (loading) return <div className="screen pad top"><Spinner label="Loading…" /></div>;
  if (!w || !key) return <div className="screen pad top stack gap-12"><p>Wine not found.</p><Link to="/">Back to search</Link></div>;

  const known = [...new Set([...tastings.map((t) => t.year), ...vintages.map((v) => v.year)])];
  const setYear = (y: number) => {
    setParams({ v: String(y) }, { replace: true });
    setChanging(false);
  };
  const askYear = year === null || changing;
  const thisV = tastings.filter((t) => t.year === year);
  const otherV = tastings.filter((t) => t.year !== year);
  const want = vintages.find((v) => v.year === year)?.want ?? false;
  const otherYears = [...new Set(otherV.map((t) => t.year))];

  async function toggleWant() {
    if (year === null || !w) return;
    await ensureWine(w);
    await ensureVintage(w.key, year, { want: !want });
  }

  return (
    <div className="screen">
      <div style={{ position: "relative" }}>
        <RegionHero region={w.region} country={w.country} height={240} />
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label="Close"
          style={{ position: "absolute", top: "calc(16px + env(safe-area-inset-top))", right: 16 }}><CloseIcon /></button>
      </div>

      <div className="stack gap-16 grow" style={{ padding: "18px 20px 24px" }}>
        <div className="stack gap-6">
          <h1 className="serif" style={{ fontSize: 28, lineHeight: 1.1 }}>{w.winery} {w.name}</h1>
          <div className="row gap-10">
            {year !== null && <span className="vintage-pill">{vintageLabel(year)}</span>}
            <span className="small muted ellipsis grow">{wineSubtitle(w)}</span>
            {year !== null && !changing && (
              <button className="btn link" style={{ height: "auto", fontSize: 13, padding: 0 }} onClick={() => setChanging(true)}>Change vintage</button>
            )}
          </div>
          {w.source === "private" && <span className="tiny muted">Private wine (added by you)</span>}
        </div>

        {askYear && (
          <div className="card">
            <VintagePicker value={year} onChange={setYear} years={[...known, ...(w.vintages ?? [])]} label="Which vintage is it?" />
          </div>
        )}

        {!askYear && thisV.length > 0 && (
          <div className="card stack gap-12" style={{ border: "1.5px solid var(--green)", borderRadius: 18 }}>
            <div className="row gap-10">
              <span style={{ width: 32, height: 32, borderRadius: 999, background: "var(--green)", color: "var(--bg)", display: "grid", placeItems: "center", flexShrink: 0 }}><CheckIcon /></span>
              <div className="stack">
                <span style={{ fontSize: 17, fontWeight: 600 }}>You've tasted this vintage</span>
                <span className="small muted">{thisV.length} tasting{thisV.length > 1 ? "s" : ""} · average {stars(avg(thisV.map((t) => t.rating)))}</span>
              </div>
            </div>
            {thisV.slice(0, 3).map((t) => <TastingLine key={t.id} t={t} />)}
          </div>
        )}

        {!askYear && thisV.length === 0 && otherV.length > 0 && (
          <div className="card stack gap-12" style={{ border: "1.5px solid var(--gold)", borderRadius: 18 }}>
            <div className="row gap-10">
              <span style={{ width: 32, height: 32, borderRadius: 999, background: "var(--gold)", color: "var(--bg)", display: "grid", placeItems: "center", flexShrink: 0 }}><CheckIcon /></span>
              <div className="stack">
                <span style={{ fontSize: 17, fontWeight: 600 }}>You've tasted another vintage</span>
                <span className="small muted">Not {vintageLabel(year!)} yet · {otherYears.map(vintageLabel).join(", ")} · average {stars(avg(otherV.map((t) => t.rating)))}</span>
              </div>
            </div>
            {otherV.slice(0, 3).map((t) => <TastingLine key={t.id} t={t} showYear />)}
          </div>
        )}

        {!askYear && tastings.length === 0 && (
          <div className="card stack gap-12" style={{ border: "1.5px dashed var(--dashed)", borderRadius: 18 }}>
            <div className="row gap-10">
              <span style={{ width: 32, height: 32, borderRadius: 999, background: "var(--gold)", color: "var(--bg)", display: "grid", placeItems: "center", flexShrink: 0 }}><StarIcon /></span>
              <div className="stack">
                <span style={{ fontSize: 17, fontWeight: 600 }}>New to you</span>
                <span className="small muted">No vintage of this wine in your collection</span>
              </div>
            </div>
            {!!close?.length && (
              <div className="stack gap-6" style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                <span className="caps">Close to what you know</span>
                {close.map(({ x, reason, rating }) => (
                  <div key={x.key} className="stack gap-4">
                    <Link to={`/wine/${encodeURIComponent(x.key)}/details`} className="row" style={{ justifyContent: "space-between", color: "var(--text)", gap: 10 }}>
                      <span style={{ fontSize: 14 }}>{x.winery} {x.name}</span>
                      <span className="gold" style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>{stars(rating)}</span>
                    </Link>
                    <span className="tiny muted">{reason}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!askYear && thisV.length > 0 && otherV.length > 0 && (
          <div className="row notice" style={{ justifyContent: "space-between" }}>
            <span className="small muted">Other vintage{otherYears.length > 1 ? "s" : ""}: <b style={{ color: "var(--text)" }}>{otherYears.map(vintageLabel).join(", ")}</b> · {fmtDate(otherV[0].date)}</span>
            <span className="gold" style={{ fontSize: 14, fontWeight: 600 }}>{stars(avg(otherV.map((t) => t.rating)))}</span>
          </div>
        )}

        {!askYear && tastings.length === 0 && (
          <Link to={`/wine/${encodeURIComponent(key)}/details?v=${year}`} className="row notice" style={{ justifyContent: "space-between", color: "var(--text)" }}>
            <span style={{ fontSize: 14 }}>The story of {w.region || w.country || "this region"} and this wine</span>
            <span className="gold row"><ChevronIcon /></span>
          </Link>
        )}

        {!askYear && (
          <div className="spacer row gap-10" style={{ paddingTop: 8 }}>
            {tastings.length === 0 ? (
              <button className="btn" style={{ flex: 1, ...(want ? { borderColor: "var(--gold)", color: "var(--gold)" } : {}) }} onClick={toggleWant} aria-pressed={want}>
                <BookmarkIcon filled={want} />{want ? "On your list" : "Want to try"}
              </button>
            ) : (
              <Link to={`/wine/${encodeURIComponent(key)}/details?v=${year}`} className="btn" style={{ flex: 1 }}>Details</Link>
            )}
            <Link to={`/wine/${encodeURIComponent(key)}/taste?v=${year}`} className="btn primary" style={{ flex: 1.4 }}>
              {tastings.length === 0 ? "Tasting it now" : "Add a tasting"}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
