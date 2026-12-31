// Pieces of the wine page (WineCard): the answer to "Have I tasted it?" and a tasting's line.
import { useLiveQuery } from "dexie-react-hooks";
import { Link } from "react-router-dom";
import { CheckIcon, StarIcon } from "../components/Icons";
import { fmtDate, stars } from "../components/bits";
import { avg, db } from "../lib/db";
import { type AnyWine } from "../lib/hooks";
import { norm } from "../lib/normalize";
import { ratingWord, vintageLabel, type Tasting } from "../lib/types";
import { grapeNames, plural, tk, tr } from "../lib/i18n";

export function wineSubtitle(w: AnyWine) {
  return [w.type && tr(w.type), grapeNames(w.grapes)].filter(Boolean).join(" · ");
}

export function TastingLine({ t, showYear }: { t: Tasting; showYear?: boolean }) {
  return (
    <div className="stack gap-4" style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
      <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
        <span className="row gap-8" style={{ fontSize: 14, fontWeight: 600, alignItems: "center", flexWrap: "wrap" }}>
          {showYear && <span className="vintage-pill" style={{ padding: "2px 7px", fontSize: 12 }}>{vintageLabel(t.year)}</span>}
          <span>{fmtDate(t.date)}{t.place ? ` · ${t.place}` : ""}</span>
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

/** The answer to "Have I tasted it?" at the top of the wine page: this vintage, another vintage, or
 *  new to you (with wines close to ones you know). With no vintage picked, it speaks of the wine. */
export function WineAnswer({ w, year, tastings }: { w: AnyWine; year: number | null; tastings: Tasting[] }) {
  const close = useCloseToKnown(w);
  const anyYear = year === null;
  const thisV = anyYear ? tastings : tastings.filter((t) => t.year === year);
  const otherV = anyYear ? [] : tastings.filter((t) => t.year !== year);
  const otherYears = [...new Set(otherV.map((t) => t.year))];
  if (thisV.length > 0) return (
    <div className="card stack gap-12" style={{ border: "1.5px solid var(--green)", borderRadius: 0 }}>
      <div className="row gap-10">
        <span style={{ width: 32, height: 32, borderRadius: 999, background: "var(--green)", color: "var(--bg)", display: "grid", placeItems: "center", flexShrink: 0 }}><CheckIcon /></span>
        <div className="stack">
          <span style={{ fontSize: 17, fontWeight: 600 }}>{anyYear ? tr("You've tasted it") : tr("You've tasted this vintage")}</span>
          <span className="small muted">{plural(thisV.length, "1 tasting", "{n} tastings")} · {thisV.length > 1 ? `${tr("average")} ` : ""}{stars(avg(thisV.map((t) => t.rating)))} {tr(ratingWord(avg(thisV.map((t) => t.rating))))}</span>
        </div>
      </div>
      {otherV.length > 0 && (
        <span className="small muted">{otherYears.length > 1 ? tr("Other vintages") : tr("Other vintage")}: <b style={{ color: "var(--text)" }}>{otherYears.map(vintageLabel).join(", ")}</b> · {stars(avg(otherV.map((t) => t.rating)))}</span>
      )}
    </div>
  );
  if (otherV.length > 0) return (
    <div className="card stack gap-12" style={{ border: "1.5px solid var(--gold)", borderRadius: 0 }}>
      <div className="row gap-10">
        <span style={{ width: 32, height: 32, borderRadius: 999, background: "var(--gold)", color: "var(--bg)", display: "grid", placeItems: "center", flexShrink: 0 }}><CheckIcon /></span>
        <div className="stack">
          <span style={{ fontSize: 17, fontWeight: 600 }}>{tr("You've tasted another vintage")}</span>
          <span className="small muted">{tr("Not {year} yet", { year: vintageLabel(year!) })} · {otherYears.map(vintageLabel).join(", ")} · {tr("average")} {stars(avg(otherV.map((t) => t.rating)))}</span>
        </div>
      </div>
    </div>
  );
  return (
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
              <Link to={`/wine/${encodeURIComponent(x.key)}`} className="row" style={{ justifyContent: "space-between", color: "var(--text)", gap: 10 }}>
                <span style={{ fontSize: 14 }}>{x.winery} {x.name}</span>
                <span className="gold" style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>{stars(rating)}</span>
              </Link>
              <span className="tiny muted">{tr(reason)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
