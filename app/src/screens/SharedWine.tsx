// What a friend sees when they open a shared wine link (#/shared?w=…): first who recommends it, with
// their stars and note, so it never looks like your own scan; then the wine, and the choices. Nothing
// is added to your cellar until you pick one.
import { useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BookmarkIcon, CloseIcon } from "../components/Icons";
import { db, ensureVintage, ensureWine, now, changeBottles } from "../lib/db";
import { countryName, grapeNames, num, regionName, tr } from "../lib/i18n";
import { serving } from "../lib/serving";
import { dropShared, rememberShared } from "../lib/sharedInbox";
import { unpackWine } from "../lib/shareWine";
import { ratingWord, vintageLabel, type StoredWine } from "../lib/types";

export function SharedWine() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const link = params.get("w");
  const x = unpackWine(link);
  const year = x?.year ?? 0;
  const vintage = useLiveQuery(() => (x ? db.vintages.get(`${x.key}|${year}`) : undefined), [x?.key, year]);
  const tasted = useLiveQuery(() => (x ? db.tastings.where("wineKey").equals(x.key).count() : 0), [x?.key]) ?? 0;
  // Remember it, so home can remind you until you save or dismiss it.
  useEffect(() => { if (x && link) rememberShared({ link, key: x.key, name: `${x.winery} ${x.name}`, from: x.from ?? "" }); }, [link]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!x) {
    return (
      <div className="screen pad stack gap-14" style={{ paddingTop: 48 }}>
        <h1 className="display" style={{ fontSize: 30 }}>{tr("This link doesn't open")}</h1>
        <p className="muted">{tr("Part of it may have been cut off when it was copied. Ask your friend to send it again.")}</p>
        <Link to="/" className="btn primary">{tr("Open my cellar")}</Link>
      </div>
    );
  }

  const onList = !!vintage?.want;
  const bottles = vintage?.bottles ?? 0;
  const details = `/wine/${encodeURIComponent(x.key)}${x.year !== null ? `?v=${x.year}` : ""}`;
  const place = [regionName(x.region), x.country && countryName(x.country)].filter(Boolean).join(", ");
  const who = x.from?.trim();
  const temp = serving({ type: x.type, grapes: x.grapes, name: x.name, region: x.region }).temp.c;
  const wine: StoredWine = {
    key: x.key, source: x.source, name: x.name, winery: x.winery, country: x.country, region: x.region,
    type: x.type, grapes: x.grapes, abv: x.abv ?? null, createdAt: now(),
  };

  async function keep() {
    await ensureWine(wine);
    await ensureVintage(x!.key, year, { want: !onList, ...(who && !onList ? { from: who } : {}) });
    dropShared(x!.key);
  }
  async function haveOne() {
    await changeBottles(wine, year, +1);
    dropShared(x!.key);
    nav(details);
  }
  async function drinking() {
    await ensureWine(wine);
    dropShared(x!.key);
    nav(`/wine/${encodeURIComponent(x!.key)}/taste${x!.year !== null ? `?v=${x!.year}` : ""}`);
  }

  return (
    <div className="screen shared">
      <div className="shared-top">
        <div className="row gap-12" style={{ alignItems: "center" }}>
          <Link to="/" aria-label={tr("Close")} className="icon-btn" style={{ color: "inherit", width: 44, height: 44, display: "grid", placeItems: "center", flexShrink: 0 }}><CloseIcon /></Link>
          <span className="caps" style={{ color: "inherit" }}>{tr("A recommendation for you")}</span>
        </div>
        <div className="row gap-12" style={{ alignItems: "center" }}>
          <span className="shared-avatar" aria-hidden="true">{(who || "?").slice(0, 1).toUpperCase()}</span>
          <span className="stack" style={{ gap: 2 }}>
            <b style={{ fontSize: 17 }} dir="auto">{who ? tr("{name} recommends this wine", { name: who }) : tr("A friend recommends this wine")}</b>
            <span className="small" style={{ opacity: 0.9 }}>{tr("Sent to you with Corkino")}</span>
          </span>
        </div>
        {(x.rating || x.note) && (
          <div className="shared-quote">
            {x.rating && <span style={{ fontWeight: 700, color: "#f3d7a0" }} dir="auto">★ {num(x.rating)} {who ? tr("from {name}", { name: who }) : ""} · {tr(ratingWord(x.rating)).toLowerCase()}</span>}
            {x.note && <span className="hand" style={{ fontSize: 23, lineHeight: 1.2 }} dir="auto">“{x.note}”</span>}
          </div>
        )}
      </div>

      <div className="pad stack gap-14" style={{ paddingTop: 18, paddingBottom: 200 }}>
        <div className="stack gap-4">
          <h1 className="display" style={{ fontSize: 28, lineHeight: 1.1, margin: 0 }} dir="auto">{x.winery} <i style={{ fontWeight: 500 }}>{x.name}</i>{x.year !== null ? <>, {vintageLabel(x.year)}</> : null}</h1>
          <span className="small muted" dir="auto">{[place, x.type && tr(x.type), grapeNames(x.grapes, 3)].filter(Boolean).join(" · ")}</span>
        </div>

        {!onList && !tasted && !bottles && (
          <p className="start-empty small">{tr("You haven't tasted or saved this wine. Nothing is added until you choose below.")}</p>
        )}
        {(onList || tasted > 0 || bottles > 0) && (
          <p className="small" role="status" style={{ margin: 0, color: "var(--green)", fontWeight: 600 }}>
            {[onList && tr("On your Want to try list."), bottles > 0 && tr("In your cellar."), tasted > 0 && tr("You've tasted it.")].filter(Boolean).join(" ")}</p>
        )}

        <div className="wine-status-box" style={{ flexDirection: "row", alignItems: "baseline", gap: 14 }}>
          <span className="display" style={{ fontSize: 24, color: "var(--gold)", whiteSpace: "nowrap" }}>{temp}</span>
          <span className="small">{tr("How to serve it, what to expect and what to eat with it are on the wine page.")}</span>
        </div>
        <Link to={details} className="small" style={{ fontWeight: 600 }}>{tr("See the full wine page")} ›</Link>
      </div>

      <div className="shared-actions">
        <button className={`btn ${onList ? "" : "primary"}`} onClick={keep} aria-pressed={onList}>
          <BookmarkIcon filled={onList} /> {onList ? tr("On my list") : tr("Save to Want to try")}
        </button>
        <div className="row gap-8">
          <button className="btn" style={{ flex: 1 }} onClick={haveOne}>{tr("I have a bottle")}</button>
          <button className="btn" style={{ flex: 1 }} onClick={drinking}>{tr("I'm drinking it")}</button>
        </div>
      </div>
    </div>
  );
}
