// Your taste profile: what you drink most and what you rate highest, from your own tastings.
import { readQuiz } from "../lib/quiz";
import { tasteInsights, type Insight } from "../lib/insights";
import { LevelCard } from "../components/Level";
import { FriendsInProfile } from "../components/FriendsBits";
import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate } from "react-router-dom";
import { BackIcon } from "../components/Icons";
import { COLOUR_DOT } from "../lib/regions";
import { avg, db, median } from "../lib/db";
import { ratingWord, vintageLabel, type Vintage } from "../lib/types";
import { useCollection, type CollItem } from "./Collection";
import { countryName, grapeName, money, num, plural, regionName, tr } from "../lib/i18n";

interface Row { name: string; count: number; avg: number | null; to?: string }

/** Group the tasted wines by some property: how many tastings, and their average stars. */
function tally(items: CollItem[], keys: (i: CollItem) => string[], to?: (k: string) => string): Row[] {
  const m = new Map<string, number[]>();
  for (const i of items) for (const k of new Set(keys(i).filter(Boolean))) m.set(k, [...(m.get(k) ?? []), ...i.tastings.map((t) => t.rating)]);
  return [...m].map(([name, rs]) => ({ name, count: rs.length, avg: avg(rs), to: to?.(name) }))
    .sort((a, b) => b.count - a.count || (b.avg ?? 0) - (a.avg ?? 0));
}

function Bars({ title, rows, max = 5, dot, name = (n) => n }: { title: string; rows: Row[]; max?: number; dot?: (n: string) => string | undefined; name?: (n: string) => string }) {
  if (!rows.length) return null;
  const top = Math.max(...rows.map((r) => r.count));
  return (
    <section className="stack gap-10">
      <span className="eyebrow">{title}</span>
      {rows.slice(0, max).map((r) => {
        const body = (
          <>
            <div className="row" style={{ justifyContent: "space-between", gap: 10 }}>
              <span className="row gap-6" style={{ fontSize: 15 }}>
                {dot?.(r.name) && <span style={{ width: 10, height: 10, borderRadius: 5, background: dot(r.name) }} />}{name(r.name)}
              </span>
              <span className="small muted" style={{ whiteSpace: "nowrap" }}>{r.count}{r.avg !== null && <> · <b className="gold">★ {num(Number(r.avg))}</b></>}</span>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: "var(--border-2)" }}>
              <div style={{ width: `${(r.count / top) * 100}%`, height: "100%", borderRadius: 3, background: "var(--gold)" }} />
            </div>
          </>
        );
        return r.to
          ? <Link key={r.name} to={r.to} className="stack gap-4" style={{ color: "var(--text)" }}>{body}</Link>
          : <div key={r.name} className="stack gap-4">{body}</div>;
      })}
    </section>
  );
}

/**
 * What you pay, from the price saved on each vintage (Price, shop, when to drink…): the average bottle,
 * whether dearer bottles please you more, the best value for your stars, and your shops.
 */
function Spending({ coll, vintages }: { coll: CollItem[]; vintages: Vintage[] }) {
  const byKey = new Map(coll.map((i) => [i.w.key, i]));
  const priced = vintages.filter((v) => v.price && byKey.has(v.wineKey)).map((v) => {
    const item = byKey.get(v.wineKey)!;
    const rating = avg(item.tastings.filter((t) => t.year === v.year).map((t) => t.rating));
    return { v, item, price: v.price!, rating };
  });
  if (!priced.length) return null;
  const average = avg(priced.map((p) => p.price))!;
  const top = priced.reduce((a, b) => (b.price > a.price ? b : a));
  const value = coll.reduce((n, i) => n + i.value, 0);

  // Dearer vs cheaper, split at the middle price, once there are at least two rated bottles on each side.
  const rated = priced.filter((p) => p.rating !== null);
  const mid = median(rated.map((p) => p.price));
  const over = rated.filter((p) => p.price > mid), under = rated.filter((p) => p.price <= mid);
  const dearer = over.length >= 2 && under.length >= 2 ? { mid, over: avg(over.map((p) => p.rating!))!, under: avg(under.map((p) => p.rating!))! } : null;

  // Best value: the bottles you liked most (your average or better, and at least ★ 3.5), cheapest first.
  const liked = Math.max(3.5, avg(rated.map((p) => p.rating!)) ?? 0);
  const bestValue = rated.filter((p) => p.rating! >= liked - 1e-9).sort((a, b) => a.price - b.price || b.rating! - a.rating!).slice(0, 3);

  const shopRows: Row[] = [];
  const shops = new Map<string, typeof priced>();
  for (const v of vintages) if (v.shop && byKey.has(v.wineKey)) {
    const item = byKey.get(v.wineKey)!;
    const rating = avg(item.tastings.filter((t) => t.year === v.year).map((t) => t.rating));
    shops.set(v.shop, [...(shops.get(v.shop) ?? []), { v, item, price: v.price ?? 0, rating }]);
  }
  for (const [name, list] of shops) shopRows.push({ name, count: list.length, avg: avg(list.filter((p) => p.rating !== null).map((p) => p.rating!)) });
  shopRows.sort((a, b) => b.count - a.count || (b.avg ?? 0) - (a.avg ?? 0));

  return (
    <section className="stack gap-16" aria-labelledby="spend-head">
      <span className="eyebrow" id="spend-head">{tr("Spending")}</span>
      <div className="facts-row">
        <div className="stack gap-2"><span className="caps">{tr("Average bottle")}</span><span style={{ fontSize: 22, fontWeight: 600 }}>{money(Math.round(average))}</span>
          <span className="tiny muted">{plural(priced.length, "1 price saved", "{n} prices saved")}</span></div>
        <div className="stack gap-2"><span className="caps">{tr("Most paid")}</span><span style={{ fontSize: 22, fontWeight: 600 }}>{money(top.price)}</span>
          <span className="tiny muted ellipsis" dir="auto">{top.item.w.name}</span></div>
        {value > 0 && <div className="stack gap-2"><span className="caps">{tr("In the cellar")}</span><span style={{ fontSize: 22, fontWeight: 600 }}>{money(value)}</span>
          <span className="tiny muted">{tr("bottles in stock")}</span></div>}
      </div>
      {dearer && (
        <p className="hand" style={{ fontSize: 22, lineHeight: 1.2, color: "var(--gold)", margin: 0 }}>
          {dearer.over - dearer.under >= 0.3
            ? tr("Paying more pays off for you: ★ {over} above {price}, ★ {under} at or below.", { over: num(dearer.over), under: num(dearer.under), price: money(dearer.mid) })
            : dearer.under - dearer.over >= 0.3
              ? tr("Your cheaper bottles win: ★ {under} at or below {price}, ★ {over} above.", { over: num(dearer.over), under: num(dearer.under), price: money(dearer.mid) })
              : tr("Price makes little difference to your stars: ★ {over} above {price}, ★ {under} at or below.", { over: num(dearer.over), under: num(dearer.under), price: money(dearer.mid) })}
        </p>
      )}
      {bestValue.length > 0 && (
        <div className="stack gap-10">
          <span className="label">{tr("Best value")}</span>
          <span className="tiny muted" style={{ marginTop: -6 }}>{tr("Wines you rated {stars} or more, cheapest first.", { stars: `★ ${num(liked)}` })}</span>
          {bestValue.map((p) => (
            <Link key={p.v.id} to={`/wine/${encodeURIComponent(p.item.w.key)}?v=${p.v.year}`} className="row" style={{ justifyContent: "space-between", color: "var(--text)", gap: 10 }}>
              <span className="serif" style={{ fontSize: 17, minWidth: 0 }} dir="auto">{p.item.w.name.toLowerCase().includes(p.item.w.winery.toLowerCase()) ? "" : `${p.item.w.winery} `}{p.item.w.name} {vintageLabel(p.v.year)}</span>
              <span style={{ whiteSpace: "nowrap" }}><b className="gold">★ {num(p.rating!)}</b> · {money(p.price)}</span>
            </Link>
          ))}
        </div>
      )}
      {shopRows.length > 0 && <Bars title={tr("Your shops")} rows={shopRows} />}
    </section>
  );
}

export function Profile() {
  const nav = useNavigate();
  const coll = useCollection() ?? [];
  const items = coll.filter((i) => i.tastings.length);
  const vintages = useLiveQuery(() => db.vintages.toArray(), []) ?? [];
  const all = items.flatMap((i) => i.tastings);
  const mean = avg(all.map((t) => t.rating));
  const grapes = tally(items, (i) => i.w.grapes, (g) => `/collection?grape=${encodeURIComponent(g)}`);
  const countries = tally(items, (i) => [i.w.country], (c) => `/collection?country=${encodeURIComponent(c)}`);
  const regions = tally(items, (i) => [i.w.region ? `${regionName(i.w.region)}, ${countryName(i.w.country)}` : ""]);
  const styles = tally(items, (i) => [i.w.type === "Dessert/Port" ? "Dessert" : i.w.type]);
  const aromaCount = new Map<string, number>();
  for (const t of all) for (const a of t.aromas) aromaCount.set(a, (aromaCount.get(a) ?? 0) + 1);
  const aromas = [...aromaCount].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const best = items.filter((i) => i.rating !== null).sort((a, b) => b.rating! - a.rating!).slice(0, 3);
  // The grape you rate highest, among those tasted at least twice.
  const favGrape = grapes.filter((g) => g.count >= 2).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))[0];

  return (
    <div className="screen">
      <div className="pad top screen-head">
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/collection"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
        <h1 className="display" style={{ fontSize: 32 }}>{tr("Taste profile")}</h1>
      </div>
      {!items.length ? (
        <div className="pad stack gap-10" style={{ paddingTop: 20 }}>
          <p className="small muted" style={{ margin: 0 }}>{tr("Rate a few wines first: your profile is built from your tastings.")}</p>
          <Link to="/quiz" className="small">{readQuiz() ? tr("Retake the taste quiz") : tr("Take the taste quiz")} ›</Link>
        </div>
      ) : (
        <div className="pad stack" style={{ gap: 28, paddingTop: 16, paddingBottom: 40 }}>
          <InShort insights={tasteInsights(items.map((i) => ({ grapes: i.w.grapes ?? [], country: i.w.country, type: i.w.type, ratings: i.tastings.map((t) => t.rating).filter((r) => r > 0) })))} />
          <LevelCard />
          <details className="profile-more">
          <summary>{tr("All the numbers")}</summary>
          <div className="stack" style={{ gap: 28, paddingTop: 16 }}>
          <div className="facts-row">
            <div className="stack gap-2"><span className="caps">{tr("Tastings")}</span><span style={{ fontSize: 22, fontWeight: 600 }}>{all.length}</span></div>
            <div className="stack gap-2"><span className="caps">{tr("Wines")}</span><span style={{ fontSize: 22, fontWeight: 600 }}>{items.length}</span></div>
            <div className="stack gap-2"><span className="caps">{tr("Average")}</span><span style={{ fontSize: 22, fontWeight: 600 }} className="gold">★ {num(Number(mean))}</span><span className="tiny muted">{tr(ratingWord(mean))}</span></div>
          </div>
          {favGrape && <p className="hand" style={{ fontSize: 24, lineHeight: 1.15, color: "var(--gold)" }}>{tr("You rate {grape} highest: ★ {avg} over {n} tastings.", { grape: grapeName(favGrape.name), avg: favGrape.avg == null ? "" : num(Number(favGrape.avg)), n: favGrape.count })}</p>}
          <Bars title={tr("Styles")} rows={styles} dot={(n) => COLOUR_DOT[n]} name={(n) => tr(n)} />
          <Bars title={tr("Grapes")} rows={grapes} />
          <Bars title={tr("Countries")} rows={countries} name={countryName} />
          <Bars title={tr("Regions")} rows={regions} />
          {aromas.length > 0 && (
            <section className="stack gap-10">
              <span className="eyebrow">{tr("Aromas you notice most")}</span>
              <div className="chips">{aromas.map(([a, n]) => <span key={a} className="chip">{tr(a)} · {n}</span>)}</div>
            </section>
          )}
          <Spending coll={coll} vintages={vintages} />
          </div>
          </details>
          <FriendsInProfile mine={all} />
          {best.length > 0 && (
            <section className="stack gap-10">
              <span className="eyebrow">{tr("Your best")}</span>
              {best.map((i) => (
                <Link key={i.w.key} to={`/wine/${encodeURIComponent(i.w.key)}`} className="row" style={{ justifyContent: "space-between", color: "var(--text)", gap: 10 }}>
                  <span className="serif" style={{ fontSize: 17 }}>{i.w.winery} {i.w.name}</span>
                  <span className="gold" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>★ {num(Number(i.rating))}</span>
                </Link>
              ))}
            </section>
          )}
          <Link to="/quiz" className="small">{readQuiz() ? tr("Retake the taste quiz") : tr("Take the taste quiz")} ›</Link>
        </div>
      )}
    </div>
  );
}

const ICON: Record<Insight["kind"], string> = { love: "♥", next: "→", skip: "✕", country: "⌖", more: "＋" };

/** Your taste in a few lines, each with something to do. */
function InShort({ insights }: { insights: Insight[] }) {
  if (!insights.length) return null;
  const v = (x: Insight) => Object.fromEntries(Object.entries(x.vars).map(([k, val]) => [k, k === "country" ? countryName(String(val)) : val]));
  return (
    <section className="in-short" aria-labelledby="in-short-h">
      <h2 id="in-short-h" className="caps" style={{ margin: 0 }}>{tr("Your taste in short")}</h2>
      {insights.map((x) => (
        <div key={x.kind} className={`in-short-row ${x.kind}`}>
          <span className="in-short-icon" aria-hidden="true">{ICON[x.kind]}</span>
          <div className="stack gap-4 grow">
            <span style={{ fontSize: 16 }}>{tr(x.text, v(x))}</span>
            {x.to && x.action && <Link to={x.to} className="small" style={{ fontWeight: 600 }}>{tr(x.action, v(x))} ›</Link>}
          </div>
        </div>
      ))}
    </section>
  );
}
