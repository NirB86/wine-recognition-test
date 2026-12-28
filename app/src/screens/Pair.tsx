// "What are we eating?": type a dish (or tap one) and see which of your bottles go with it, best first,
// with why and the serving temperature; plus what to look for if buying. Rules in lib/pairing.ts.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BackIcon } from "../components/Icons";
import { useCollection } from "./Collection";
import { DISHES, dishKinds, grapesToBuy, pairScore, stylesToBuy, type DishKind } from "../lib/pairing";
import { serving } from "../lib/serving";
import { plural, tk, tr } from "../lib/i18n";
import { colourDot } from "../components/bits";

const memo = { get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* not allowed */ } } };
const QUICK = ["steak", "chicken", "whitefish", "seafood", "tomato", "spicy", "shawarma", "veg", "cheese", "chocolate"];
const LEVEL_NAMES = { great: tk("Great match"), good: tk("Good match"), ok: tk("Would do"), poor: "" } as const;

export function Pair() {
  const nav = useNavigate();
  const items = useCollection();
  const [text, setText] = useState(() => memo.get("pair-dish") ?? "");
  const [picked, setPicked] = useState<DishKind[] | null>(null);
  const kinds = picked ?? dishKinds(text);
  const cellar = (items ?? []).filter((i) => i.bottles > 0);
  const scored = kinds.length ? cellar.map((i) => ({ i, p: pairScore(i.w, kinds) }))
    .filter((x) => x.p.level !== "poor")
    .sort((a, b) => b.p.score - a.p.score || (b.i.rating ?? 0) - (a.i.rating ?? 0)) : [];
  const top = scored.filter((x) => x.p.level !== "ok").slice(0, 6);
  const also = scored.filter((x) => x.p.level === "ok").slice(0, 3);
  const buy = grapesToBuy(kinds);
  const buyStyles = stylesToBuy(kinds);
  const typed = text.trim().length >= 3;
  const choose = (d: DishKind) => { setPicked([d]); setText(tr(d.name)); memo.set("pair-dish", tr(d.name)); };

  const row = ({ i, p }: (typeof scored)[number]) => (
    <Link key={i.w.key} to={`/wine/${encodeURIComponent(i.w.key)}`} className="list-row">
      <div className="bar" style={{ background: colourDot(i.w.type) }} />
      <div className="grow stack gap-4" style={{ minWidth: 0 }}>
        <b><bdi>{i.w.winery}</bdi></b>
        <span><bdi>{i.w.name}</bdi></span>
        <span className="tiny muted"><bdi dir="ltr">{serving({ type: i.w.type, grapes: i.w.grapes ?? [], name: i.w.name, region: i.w.region }).temp.c}</bdi>{" · "}{[plural(i.bottles, "1 bottle", "{n} bottles"), i.rating !== null ? `★ ${i.rating.toFixed(1)}` : ""].filter(Boolean).join(" · ")}</span>
      </div>
      <span className="tiny" style={{ flexShrink: 0, fontWeight: 700, color: p.level === "great" ? "var(--green)" : p.level === "good" ? "var(--text)" : "var(--muted)" }}>{tr(LEVEL_NAMES[p.level])}</span>
    </Link>
  );

  return (
    <div className="screen">
      <div className="pad top row gap-10" style={{ justifyContent: "space-between" }}>
        <div className="stack gap-4">
          <span className="eyebrow">{tr("Food and wine")}</span>
          <h1 className="display" style={{ fontSize: 30, lineHeight: 1.1 }}>{tr("What are you eating?")}</h1>
        </div>
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
      </div>
      <div className="pad stack" style={{ gap: 18, paddingTop: 12, paddingBottom: 32 }}>
        <input id="dish" className="input" dir="auto" value={text} placeholder={tr("e.g. steak, sushi, shakshuka")}
          aria-label={tr("The dish")} autoComplete="off"
          onChange={(e) => { setText(e.target.value); setPicked(null); memo.set("pair-dish", e.target.value); }} />
        {!kinds.length && (
          <div className="stack gap-8">
            {typed && <span className="small" role="status">{tr("We don't know this dish yet. Pick the closest:")}</span>}
            <div className="row gap-8" style={{ flexWrap: "wrap" }}>
              {(typed ? DISHES : DISHES.filter((d) => QUICK.includes(d.id))).map((d) => (
                <button key={d.id} className="chip" style={{ minHeight: 40 }} onClick={() => choose(d)}>{tr(d.name)}</button>
              ))}
            </div>
          </div>
        )}
        {kinds.length > 0 && (
          <>
            <div className="pair-read stack gap-4">
              <span className="caps">{tr("We read")}</span>
              <b>{kinds.map((d) => tr(d.name)).join(" · ")}</b>
              <span className="small">{tr(kinds[0].why)}</span>
              {kinds.slice(1).map((d) => <span key={d.id} className="small">{tr(d.why)}</span>)}
            </div>
            <section className="stack gap-8">
              <h2 className="caps" style={{ margin: 0 }}>{tr("From your cellar")}</h2>
              {items && !cellar.length ? (
                <p className="small muted" style={{ margin: 0 }}>{tr("No bottles in your cellar yet. On a wine's page, tap + to add the bottles you have.")}</p>
              ) : top.length ? (
                <div className="list">{top.map(row)}</div>
              ) : (
                <p className="small muted" style={{ margin: 0 }}>{tr("None of your bottles is a good match for this dish.")}</p>
              )}
              {also.length > 0 && (
                <>
                  <span className="tiny muted">{tr("Would also do:")}</span>
                  <div className="list">{also.map(row)}</div>
                </>
              )}
            </section>
            {(buy.length > 0 || buyStyles.length > 0) && (
              <section className="stack gap-6">
                <h2 className="caps" style={{ margin: 0 }}>{tr("If you're buying")}</h2>
                <p className="small" style={{ margin: 0 }}>
                  {buy.length ? tr("Look for: {grapes}", { grapes: buy.join(", ") }) : tr("Look for: {grapes}", { grapes: buyStyles.map((s) => tr(s)).join(", ") })}</p>
              </section>
            )}
            <span className="tiny muted">{tr("Classic pairing rules, as a guide. Your taste comes first.")}</span>
          </>
        )}
      </div>
    </div>
  );
}
