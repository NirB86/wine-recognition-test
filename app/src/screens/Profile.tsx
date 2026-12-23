// Your taste profile: what you drink most and what you rate highest, from your own tastings.
import { Link, useNavigate } from "react-router-dom";
import { BackIcon } from "../components/Icons";
import { COLOUR_DOT } from "../lib/regions";
import { avg } from "../lib/db";
import { ratingWord } from "../lib/types";
import { useCollection, type CollItem } from "./Collection";
import { countryName, num, tr } from "../lib/i18n";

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
              <span className="small muted" style={{ whiteSpace: "nowrap" }}>{r.count} · <b className="gold">★ {num(Number(r.avg))}</b></span>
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

export function Profile() {
  const nav = useNavigate();
  const items = (useCollection() ?? []).filter((i) => i.tastings.length);
  const all = items.flatMap((i) => i.tastings);
  const mean = avg(all.map((t) => t.rating));
  const grapes = tally(items, (i) => i.w.grapes, (g) => `/collection?grape=${encodeURIComponent(g)}`);
  const countries = tally(items, (i) => [i.w.country], (c) => `/collection?country=${encodeURIComponent(c)}`);
  const regions = tally(items, (i) => [i.w.region ? `${i.w.region}, ${countryName(i.w.country)}` : ""]);
  const styles = tally(items, (i) => [i.w.type === "Dessert/Port" ? "Dessert" : i.w.type]);
  const aromaCount = new Map<string, number>();
  for (const t of all) for (const a of t.aromas) aromaCount.set(a, (aromaCount.get(a) ?? 0) + 1);
  const aromas = [...aromaCount].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const best = items.filter((i) => i.rating !== null).sort((a, b) => b.rating! - a.rating!).slice(0, 3);
  // The grape you rate highest, among those tasted at least twice.
  const favGrape = grapes.filter((g) => g.count >= 2).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))[0];

  return (
    <div className="screen">
      <div className="pad top row gap-10" style={{ justifyContent: "space-between" }}>
        <h1 className="display" style={{ fontSize: 32 }}>{tr("Taste profile")}</h1>
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/collection"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
      </div>
      {!items.length ? (
        <p className="pad small muted" style={{ paddingTop: 20 }}>{tr("Rate a few wines first: your profile is built from your tastings.")}</p>
      ) : (
        <div className="pad stack" style={{ gap: 28, paddingTop: 16, paddingBottom: 40 }}>
          <div className="facts-row">
            <div className="stack gap-2"><span className="caps">{tr("Tastings")}</span><span style={{ fontSize: 22, fontWeight: 600 }}>{all.length}</span></div>
            <div className="stack gap-2"><span className="caps">{tr("Wines")}</span><span style={{ fontSize: 22, fontWeight: 600 }}>{items.length}</span></div>
            <div className="stack gap-2"><span className="caps">{tr("Average")}</span><span style={{ fontSize: 22, fontWeight: 600 }} className="gold">★ {num(Number(mean))}</span><span className="tiny muted">{tr(ratingWord(mean))}</span></div>
          </div>
          {favGrape && <p className="hand" style={{ fontSize: 24, lineHeight: 1.15, color: "var(--gold)" }}>{tr("You rate {grape} highest: ★ {avg} over {n} tastings.", { grape: favGrape.name, avg: favGrape.avg == null ? "" : num(Number(favGrape.avg)), n: favGrape.count })}</p>}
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
          {best.length > 0 && (
            <section className="stack gap-10">
              <span className="eyebrow">{tr("Your best")}</span>
              {best.map((i) => (
                <Link key={i.w.key} to={`/wine/${encodeURIComponent(i.w.key)}/details`} className="row" style={{ justifyContent: "space-between", color: "var(--text)", gap: 10 }}>
                  <span className="serif" style={{ fontSize: 17 }}>{i.w.winery} {i.w.name}</span>
                  <span className="gold" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>★ {num(Number(i.rating))}</span>
                </Link>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
