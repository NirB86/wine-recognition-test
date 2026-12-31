// "Invited to dinner?": what's being served (or "for the hosts"), up to how much, kosher or not, and
// three supermarket bottles that fit, with their price and a line to say. Rules in lib/bring.ts.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BackIcon } from "../components/Icons";
import { Cork } from "../components/Logo";
import { ShelfLine } from "../components/ShelfLine";
import { useRated } from "../components/Fit";
import { DISHES, type DishKind } from "../lib/pairing";
import { toBring } from "../lib/bring";
import { isKosher, pricedKeys, pricesOf, useShelf } from "../lib/shelf";
import { search, type WineEntry } from "../lib/searchClient";
import { tk, tr } from "../lib/i18n";

const memo = { get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* not allowed */ } } };
const DISH_IDS = ["steak", "chicken", "whitefish", "seafood", "tomato", "creamy", "spicy", "shawarma", "veg", "cheese", "chocolate"];
const BUDGETS = [50, 80, 120, 200];
const LEVEL = { great: tk("Great with the food"), good: tk("Goes well with the food"), ok: tk("Would do with the food") } as const;
const HOSTS = "hosts";

export function Bring() {
  const nav = useNavigate();
  const ready = useShelf();
  const rated = useRated();
  const [dish, setDish] = useState<string | null>(() => memo.get("bring-dish"));
  const [budget, setBudget] = useState(() => Number(memo.get("bring-budget")) || 80);
  const [kosher, setKosher] = useState(() => memo.get("bring-kosher") === "1");
  const [wines, setWines] = useState<WineEntry[] | null>(null);

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    const keys = pricedKeys();
    search.get(keys).then((ws) => alive && setWines(ws.filter((w): w is WineEntry => !!w))).catch(() => alive && setWines([]));
    return () => { alive = false; };
  }, [ready]);

  const kind: DishKind | null = dish && dish !== HOSTS ? DISHES.find((d) => d.id === dish) ?? null : null;
  const picks = useMemo(() => {
    if (!wines || !dish) return null;
    const shelf = wines.map((w) => { const p = pricesOf(w.key)[0]; return p && { w, price: p.price, chain: p.chain, kosher: isKosher(w.key) }; })
      .filter((x): x is NonNullable<typeof x> => !!x);
    return toBring(shelf, { dish: kind, budget, kosher }, rated ?? []);
  }, [wines, dish, kind, budget, kosher, rated]);

  const pick = (id: string) => { setDish(id); memo.set("bring-dish", id); };
  const chip = (on: boolean) => ({ minHeight: 40, ...(on ? { background: "var(--gold)", color: "var(--bg)", border: 0, fontWeight: 600 } : {}) });

  return (
    <div className="screen">
      <div className="pad top screen-head">
        <button onClick={() => (history.length > 1 ? nav(-1) : nav("/"))} className="icon-btn" aria-label={tr("Back")}><BackIcon /></button>
        <div className="stack gap-4">
          <span className="eyebrow">{tr("Bring a bottle")}</span>
          <h1 className="display" style={{ fontSize: 28, lineHeight: 1.1 }}>{tr("Invited to dinner?")}</h1>
        </div>
      </div>
      <div className="pad stack" style={{ gap: 20, paddingTop: 12, paddingBottom: 32 }}>
        <section className="stack gap-8" aria-labelledby="bring-dish">
          <h2 id="bring-dish" className="somm-q">{tr("What's being served?")}</h2>
          <div className="row gap-8" style={{ flexWrap: "wrap" }}>
            <button className="chip" aria-pressed={dish === HOSTS} style={chip(dish === HOSTS)} onClick={() => pick(HOSTS)}>{tr("Not sure: for the hosts")}</button>
            {DISHES.filter((d) => DISH_IDS.includes(d.id)).map((d) => (
              <button key={d.id} className="chip" aria-pressed={dish === d.id} style={chip(dish === d.id)} onClick={() => pick(d.id)}>{tr(d.name)}</button>
            ))}
          </div>
        </section>

        <section className="stack gap-8" aria-labelledby="bring-budget">
          <h2 id="bring-budget" className="somm-q">{tr("Up to how much?")}</h2>
          <div className="row gap-8" style={{ flexWrap: "wrap" }}>
            {BUDGETS.map((b) => (
              <button key={b} className="chip" aria-pressed={budget === b} style={chip(budget === b)}
                onClick={() => { setBudget(b); memo.set("bring-budget", String(b)); }}>₪{b}</button>
            ))}
            <button className="chip" aria-pressed={kosher} style={chip(kosher)}
              onClick={() => { setKosher(!kosher); memo.set("bring-kosher", kosher ? "0" : "1"); }}>{kosher ? "✓ " : ""}{tr("Kosher")}</button>
          </div>
        </section>

        {dish && (picks === null ? (
          <div className="row gap-8 small muted"><div className="spinner" />{tr("Looking at the supermarket shelves…")}</div>
        ) : picks.length === 0 ? (
          <div className="help-card stack gap-8" role="status">
            <b>{tr("No supermarket bottle fits this yet.")}</b>
            <span className="small">{tr("Try a higher budget or another dish.")}</span>
          </div>
        ) : (
          <section className="stack gap-12" aria-live="polite">
            <div className="say"><span className="say-face" aria-hidden="true"><Cork size={36} mood="happy" /></span>
              <p>{picks.length === 1 ? tr("Here's the bottle I'd bring.") : tr("Here are the bottles I'd bring.")}</p></div>
            {picks.map((p, n) => (
              <Link key={p.w.key} to={`/wine/${encodeURIComponent(p.w.key)}`} className="card stack gap-8" style={{ color: "inherit", textDecoration: "none" }}>
                {n === 0 && <span className="eyebrow">{tr("My pick")}</span>}
                <span className="serif" dir="auto" style={{ fontSize: 16, fontWeight: 600 }}><bdi>{p.w.winery}</bdi> <bdi>{p.w.name}</bdi></span>
                <ShelfLine wineKey={p.w.key} compact />
                <span className="small muted">{[p.w.type && tr(p.w.type), p.pair && tr(LEVEL[p.pair]), p.fit ? tr("{pct}% your taste", { pct: p.fit }) : ""].filter(Boolean).join(" · ")}</span>
                <span className="small">💬 {tr("To say as you hand it over:")} <i>“{tr(p.line)}”</i></span>
              </Link>
            ))}
            <span className="small muted">{tr("From the wines Israeli supermarkets sell, at their online-store prices. Prices in a branch can differ.")}</span>
          </section>
        ))}
      </div>
    </div>
  );
}
