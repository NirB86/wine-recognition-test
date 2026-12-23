// What a friend sees when they open a shared wine link (#/shared?w=…): the wine, the sender's stars
// and note if they sent them, and "Want to try" to keep it on their own list.
import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BookmarkIcon } from "../components/Icons";
import { Sunset } from "../components/Sunset";
import { stars } from "../components/bits";
import { db, ensureVintage, ensureWine, now } from "../lib/db";
import { countryName, tr } from "../lib/i18n";
import { unpackWine } from "../lib/shareWine";
import { ratingWord, vintageLabel, type StoredWine } from "../lib/types";

export function SharedWine() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const x = unpackWine(params.get("w"));
  const year = x?.year ?? 0;
  const vintage = useLiveQuery(() => (x ? db.vintages.get(`${x.key}|${year}`) : undefined), [x?.key, year]);
  const tasted = useLiveQuery(() => (x ? db.tastings.where("wineKey").equals(x.key).count() : 0), [x?.key]) ?? 0;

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
  const details = `/wine/${encodeURIComponent(x.key)}/details${x.year !== null ? `?v=${x.year}` : ""}`;
  const place = [x.region, x.country && countryName(x.country)].filter(Boolean).join(", ");

  async function keep() {
    if (!x) return;
    const w: StoredWine = {
      key: x.key, source: x.source, name: x.name, winery: x.winery, country: x.country, region: x.region,
      type: x.type, grapes: x.grapes, abv: x.abv ?? null, createdAt: now(),
    };
    await ensureWine(w);
    await ensureVintage(x.key, year, { want: !onList });
  }

  return (
    <div className="screen">
      <Sunset type={x.type} height={220}>
        <span className="kicker">{x.from ? tr("{name} recommends", { name: x.from }) : tr("A friend recommends")}</span>
        <h1 className="cover-title" dir="auto">{x.name}{x.year !== null ? <>, {vintageLabel(x.year)}</> : null}</h1>
        <span className="cover-by" dir="auto">{x.winery}</span>
      </Sunset>
      <div className="pad stack gap-16" style={{ paddingTop: 20, paddingBottom: 32 }}>
        <span className="small muted">{[x.type && tr(x.type), place, x.grapes.slice(0, 3).join(", ")].filter(Boolean).join(" · ")}</span>
        {(x.rating || x.note) && (
          <div className="mag-story" style={{ margin: 0 }}>
            <div className="stack gap-6 grow">
              {x.note && <p dir="auto" style={{ margin: 0, fontFamily: "var(--serif)", fontStyle: "italic", fontSize: 19, lineHeight: 1.4 }}>“{x.note}”</p>}
              {x.rating && <span className="hand gold" style={{ fontSize: 21, lineHeight: 1 }}>{stars(x.rating)} {tr(ratingWord(x.rating)).toLowerCase()}</span>}
              {x.from && <span className="tiny muted" dir="auto">— {x.from}</span>}
            </div>
          </div>
        )}
        <button className={`btn ${onList ? "" : "primary"}`} onClick={keep} aria-pressed={onList}>
          <BookmarkIcon filled={onList} /> {onList ? tr("On my list") : tr("Want to try")}
        </button>
        {onList && <p className="small muted" role="status">{tr("Saved in your cellar, under Want to try.")}</p>}
        {(onList || tasted > 0 || x.source === "xwines") && (
          <button className="btn" onClick={() => nav(x.source === "xwines" && !onList && !tasted ? `/wine/${encodeURIComponent(x.key)}${x.year !== null ? `?v=${x.year}` : ""}` : details)}>
            {tr("More about this wine")}
          </button>
        )}
        <Link to="/" className="small" style={{ alignSelf: "center" }}>{tr("Open my cellar")}</Link>
      </div>
    </div>
  );
}
