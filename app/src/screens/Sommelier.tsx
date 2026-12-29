// "Ask the sommelier": the occasion, the food and (only if we don't know it yet) your taste, one tap
// each; then three wines to buy, each with why and how to serve it. Rules in lib/sommelier.ts.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Spinner, colourDot } from "../components/bits";
import { useRated, useRealRated } from "../components/Fit";
import { useDataset } from "../lib/hooks";
import { search, type WineEntry } from "../lib/searchClient";
import { serving } from "../lib/serving";
import { countryName, ltr, money, tk, tr } from "../lib/i18n";
import { readQuiz } from "../lib/quiz";
import { priceyBecause } from "../lib/pricey";
import { norm } from "../lib/normalize";
import { useLiveQuery } from "dexie-react-hooks";
import { db, ensureVintage, ensureWine } from "../lib/db";
import { useCollection } from "./Collection";
import { HowWasIt } from "../components/HowWasIt";
import { clearNo, gotIt, keepLast, lastAnswers, noList, sayNo, undoNo } from "../lib/sommMemory";
import { FOODS, KINDS, OCCASIONS, TASTES, cellarScore, classicWhy, dishOf, fromHome, recommend, seasonOf, youWhy, type Answers, type Occasion, type Taste } from "../lib/sommelier";

const COUNTRY_KEY = "cepage-somm-country";
// Countries that make little wine but where people buy it (the wine list's own countries come from it)
const ELSEWHERE = ["United Kingdom", "Ireland", "Netherlands", "Belgium", "Luxembourg", "Denmark", "Sweden", "Norway", "Finland", "Iceland",
  "Poland", "Estonia", "Latvia", "Lithuania", "Singapore", "Japan", "China", "Hong Kong", "South Korea", "Taiwan", "India", "Thailand",
  "Philippines", "Vietnam", "United Arab Emirates", "Cyprus", "Malta", "Colombia", "Peru", "Costa Rica", "Panama", "Nigeria", "Kenya", "Egypt"];
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* not allowed */ } },
};

type Card = { role: "you" | "insists" | "classic"; kind: string; wine: WineEntry; why: string[]; local: boolean; alts: WineEntry[] };
const ROLE = { you: tk("Made for you"), insists: tk("The sommelier insists"), classic: tk("The classic") } as const;

export function Sommelier() {
  const { ready } = useDataset();
  const rated = useRated();
  const real = useRealRated();
  const [occasion, setOccasion] = useState<Occasion | null>(null);
  const [food, setFood] = useState<string | null>(null);
  const [taste, setTaste] = useState<Taste | null>(null);
  const [dish, setDish] = useState(""); // a dish typed in words
  // where you are: the first question, asked once and remembered ("*": not listed, wines from anywhere)
  const [where, setWhere] = useState<string | null>(() => store.get(COUNTRY_KEY));
  const country = where && where !== "*" ? where : "";
  const [typed, setTyped] = useState("");
  const [countries, setCountries] = useState<string[]>([]);
  const [cards, setCards] = useState<Card[] | null>(null);
  const [turn, setTurn] = useState<Record<string, number>>({});
  // "not for me": kept on the phone (counts per kind), and hidden from this answer at once
  const [noes, setNoes] = useState<Record<string, number>>(() => noList());
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [last] = useState(() => lastAnswers()); // your last answers, offered back as one tap
  // what you paid for wines you've bought (the highest, per wine), and the wines you want to try
  const mine = useLiveQuery(async () => {
    const paid = new Map<string, number>(), want = new Set<string>();
    for (const v of await db.vintages.toArray()) {
      if (v.price) paid.set(v.wineKey, Math.max(paid.get(v.wineKey) ?? 0, v.price));
      if (v.want) want.add(v.wineKey);
    }
    return { paid, want };
  }, []);
  const paid = mine?.paid;
  const items = useCollection();
  const season = seasonOf(country);
  const scrolled = useRef(false); // the answer scrolls into view once
  // your taste is known from 3 rated wines or the taste quiz; else ask
  const knowsTaste = (real?.length ?? 0) >= 3 || !!readQuiz();
  const done = where !== null && !!occasion && !!food && (knowsTaste || !!taste);

  const [shops, setShops] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!ready) return;
    search.facets().then((f) => setCountries(f.countries));
    search.shopWineries().then((w) => setShops(new Set(w)));
  }, [ready]);

  useEffect(() => {
    if (!done || !ready || !rated) return setCards(null);
    let alive = true;
    const a: Answers = { occasion: occasion!, food: food!, taste: taste ?? undefined, season };
    const r = recommend(a, rated, noes);
    keepLast({ occasion: a.occasion, food: a.food, taste: a.taste });
    const skip = new Set((real ?? []).map((x) => x.key));
    (async () => {
      const used = new Set<string>(), usedKinds = new Set<string>(), usedWineries = new Set<string>();
      // a wine of this kind: from your country when it makes one, the best known first
      // abroad: only when no kind for this role is made where you are (no Santorini wine in Paris)
      const find = async (kind: (typeof r.you)[number], abroad: boolean) => {
        for (const c of !country ? [""] : abroad ? [""] : [country]) {
          const res = await search.criteria({ type: kind.type, grape: kind.grape, country: c || undefined, n: 30 });
          // mostly that grape (a blend with a little of it isn't what the sommelier means), and a winery
          // not already on another card
          const ok = res.results.filter((w) => !skip.has(w.key) && !used.has(w.key) && !usedWineries.has(w.winery) && w.name && w.winery
            && (!kind.grape || norm(w.grapes?.[0] ?? "") === norm(kind.grape)));
          // in Israel, a producer the supermarkets sell comes first among the five best known: the easiest to buy
          const shop = c === "Israel" ? ok.slice(0, 5).findIndex((w) => shops.has(w.winery)) : -1;
          if (shop > 0) ok.unshift(...ok.splice(shop, 1));
          if (ok.length) return { wine: ok[0], alts: ok.slice(1, 6), local: !!c };
        }
        return null;
      };
      const out: Card[] = [];
      const take = async (role: Card["role"], options: { kind: (typeof r.you)[number]; why: string[] }[]) => {
        for (const abroad of country ? [false, true] : [true]) {
          for (const o of options) {
            if (usedKinds.has(o.kind.id) || hidden.has(o.kind.id)) continue;
            const f = await find(o.kind, abroad);
            if (!f) continue;
            used.add(f.wine.key); usedKinds.add(o.kind.id); usedWineries.add(f.wine.winery);
            // "From volcanic Santorini" fits only a Santorini bottle: else the wine's own words and the food's rule
            const why = role === "insists" && !fromHome(o.kind.id, f.wine.country) ? classicWhy(o.kind, a).reverse() : o.why;
            out.push({ role, kind: o.kind.id, ...f, why });
            return;
          }
        }
      };
      await take("you", r.you.map((k) => ({ kind: k, why: youWhy(k, a, rated) })));
      await take("insists", r.insists.map((x) => ({ kind: x.kind, why: [x.why] })));
      await take("classic", r.classic.map((k) => ({ kind: k, why: classicWhy(k, a) })));
      if (alive) setCards(out);
    })();
    return () => { alive = false; };
  }, [done, ready, rated, real, occasion, food, taste, country, season, shops, noes, hidden]);

  const reset = () => { scrolled.current = false; scrollTo({ top: 0 }); setOccasion(null); setFood(null); setDish(""); setTaste(null); setTurn({}); setHidden(new Set()); };
  const options = <T extends string>(list: { v: T; label: string }[], on: T | null, pick: (v: T) => void, label: string) => (
    <div className="qgrid" role="group" aria-label={label}>
      {list.map((o) => <button key={o.v} className={`qopt ${on === o.v ? "on" : ""}`} aria-pressed={on === o.v} onClick={() => pick(o.v)}>{tr(o.label)}</button>)}
    </div>
  );
  // An answered question shrinks to one line; tap it to change the answer.
  const answered = (q: string, a: string, change: () => void) => (
    <button className="somm-answer" onClick={change}><span className="tiny muted">{q}</span><b>{a}</b><span className="tiny gold">{tr("Change")}</span></button>
  );
  const label = <T extends string>(list: { v: T; label: string }[], v: T) => tr(list.find((o) => o.v === v)!.label);

  return (
    <div className="screen with-nav">
      <div className="pad top stack gap-4">
        <span className="eyebrow">{tr("Ask the sommelier")}</span>
        <h1 className="display" style={{ fontSize: 30, lineHeight: 1.1 }}>{tr("Which wine tonight?")}</h1>
      </div>
      <div className="pad stack" style={{ gap: 18, paddingTop: 16, paddingBottom: 32 }}>
        <HowWasIt />
        {where === null ? (
          <section className="stack gap-8">
            <h2 className="somm-q">{tr("Where are you?")}</h2>
            <span className="small muted">{tr("The sommelier picks wines you can find there.")}</span>
            <input id="somm-country" className="input" dir="auto" autoComplete="off" value={typed} placeholder={tr("Type your country")}
              aria-label={tr("Where are you?")} onChange={(e) => setTyped(e.target.value)} />
            {(() => {
              const q = norm(typed);
              const all = [...new Set([...countries, ...ELSEWHERE])].filter(Boolean).map((c) => ({ c, name: countryName(c) }))
                .sort((a, b) => a.name.localeCompare(b.name));
              // no list to scroll: suggestions once you've typed two letters
              if (q.length < 2) return null;
              const hits = all.filter((x) => norm(x.name).split(" ").some((w) => w.startsWith(q)) || norm(x.name).startsWith(q) || norm(x.c).startsWith(q));
              const pick = (c: string) => { setWhere(c); store.set(COUNTRY_KEY, c); setTyped(""); };
              return (
                <div className="qgrid" role="group" aria-label={tr("Where are you?")}>
                  {hits.slice(0, 6).map((x) => <button key={x.c} className="qopt" onClick={() => pick(x.c)}>{x.name}</button>)}
                  <button className="qopt" onClick={() => pick("*")}>{tr("My country isn't listed")}</button>
                </div>
              );
            })()}
          </section>
        ) : answered(tr("Where you are"), where === "*" ? tr("Anywhere") : countryName(where), () => { setWhere(null); setOccasion(null); setFood(null); })}
        {where !== null && (!occasion ? (
          <section className="stack gap-8">
            {last && OCCASIONS.some((o) => o.v === last.occasion) && (
              <button className="somm-again" onClick={() => { setOccasion(last.occasion); setFood(last.food); if (last.taste) setTaste(last.taste); }}>
                <b>{tr("Same as last time")}</b>
                <span className="small muted">{[label(OCCASIONS, last.occasion), FOODS.some((f) => f.v === last.food) ? label(FOODS, last.food) : last.food,
                  !knowsTaste && last.taste ? label(TASTES, last.taste) : ""].filter(Boolean).join(" · ")}</span>
              </button>
            )}
            <h2 className="somm-q">{tr("What's the occasion?")}</h2>{options(OCCASIONS, occasion, setOccasion, tr("What's the occasion?"))}
          </section>
        ) : answered(tr("The occasion"), label(OCCASIONS, occasion), () => { setOccasion(null); setFood(null); }))}
        {occasion && (!food ? (
          <section className="stack gap-8">
            <h2 className="somm-q">{tr("What are you eating?")}</h2>
            {/* a dish in words ("lamb curry", "shakshuka"): read into dish kinds by lib/pairing.ts */}
            <form className="row gap-8" onSubmit={(e) => { e.preventDefault(); if (dishOf(dish).length) setFood(dish.trim()); }}>
              <input id="somm-dish" className="input grow" dir="auto" autoComplete="off" value={dish} placeholder={tr("Type the dish, e.g. lamb curry")}
                aria-label={tr("Type the dish")} onChange={(e) => setDish(e.target.value)} />
              {dish.trim().length >= 3 && <button className="btn primary" disabled={!dishOf(dish).length}>{tr("Ask")}</button>}
            </form>
            {dish.trim().length >= 3 && (dishOf(dish).length
              ? <span className="small muted">{tr("The sommelier reads: {kinds}", { kinds: dishOf(dish).map((d) => tr(d.name).toLowerCase()).join(" + ") })}</span>
              : <span className="small muted" role="status">{tr("We don't know this dish yet. Pick the closest:")}</span>)}
            {options(FOODS, food, setFood, tr("What are you eating?"))}
          </section>
        ) : answered(tr("The food"), FOODS.some((f) => f.v === food) ? label(FOODS, food) : food, () => { setFood(null); setDish(""); }))}
        {occasion && food && !knowsTaste && (!taste ? (
          <section className="stack gap-8">
            <h2 className="somm-q">{tr("What do you like in a wine?")}</h2>
            {options(TASTES, taste, setTaste, tr("What do you like in a wine?"))}
            <Link className="small gold" to="/quiz">{tr("Or take the 1-minute taste quiz")}</Link>
          </section>
        ) : taste && answered(tr("Your taste"), label(TASTES, taste), () => setTaste(null)))}

        {done && (cards === null ? <div className="row gap-8 small muted"><Spinner /> {tr("The sommelier is thinking…")}</div> : (
          <section className="stack gap-12" aria-live="polite" ref={(el) => { if (el && !scrolled.current) { scrolled.current = true; el.scrollIntoView({ behavior: "smooth", block: "start" }); } }}>
            {season && <p className="small muted" style={{ margin: 0 }}>{season === "summer"
              ? tr("Warm season in {country}: the sommelier leans to fresher wines.", { country: countryName(country) })
              : tr("Cold season in {country}: the sommelier leans to fuller, warming wines.", { country: countryName(country) })}</p>}
            {(() => {
              // a bottle you already own that fits: before buying anything
              const a: Answers = { occasion: occasion!, food: food!, taste: taste ?? undefined, season };
              const best = (items ?? []).filter((i) => i.bottles > 0).map((i) => ({ i, s: cellarScore(i.w, a) }))
                .filter((x) => x.s > 0).sort((x, y) => y.s - x.s || (y.i.rating ?? 0) - (x.i.rating ?? 0))[0];
              return best && (
                <Link to={`/wine/${encodeURIComponent(best.i.w.key)}`} className="somm-cellar">
                  <span className="eyebrow">{tr("In your cellar already")}</span>
                  <b><bdi>{best.i.w.winery}</bdi> · <bdi>{best.i.w.name}</bdi></b>
                  <span className="small">{tr("It goes with this, no need to buy. Or pick one of these:")}</span>
                </Link>
              );
            })()}
            {cards.length === 0 && <p className="small">{tr("No wine found for this. Try another answer.")}</p>}
            {cards.map((c) => {
              const n = turn[c.role] ?? 0;
              const list = [c.wine, ...c.alts];
              const w = list[n % list.length];
              const s = serving({ type: w.type, grapes: w.grapes ?? [], name: w.name, region: w.region });
              return (
                <article key={c.role} className={`somm-card ${c.role}`}>
                  <span className="eyebrow">{tr(ROLE[c.role])}</span>
                  <Link to={`/wine/${encodeURIComponent(w.key)}`} className="stack gap-2" style={{ textDecoration: "none", color: "inherit" }}>
                    <span className="row gap-8" style={{ alignItems: "baseline" }}><span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 9, flexShrink: 0, background: colourDot(w.type) }} /><b><bdi>{w.winery}</bdi></b></span>
                    <span><bdi>{w.name}</bdi></span>
                    <span className="tiny muted">{[(w.grapes ?? []).slice(0, 2).join(", "), w.region, countryName(w.country)].filter(Boolean).join(" · ")}</span>
                  </Link>
                  {(() => {
                    // The list has no prices: a sommelier's warning when the place or the label says expensive,
                    // with a cheaper wine of the same kind if there is one
                    const what = priceyBecause(w);
                    const you = paid?.get(w.key);
                    const cheaper = what ? list.findIndex((x, i) => i !== n % list.length && !priceyBecause(x)) : -1;
                    if (!what && !you) return null;
                    return (
                      <p className="somm-price" style={{ margin: 0 }}>
                        {you ? tr("You paid {price} for it.", { price: money(you) }) : tr("A note: usually on the expensive side ({what}).", { what: what ?? "" })}
                        {cheaper >= 0 && <>{" "}<button className="somm-next" onClick={() => setTurn((t) => ({ ...t, [c.role]: cheaper }))}>{tr("Something cheaper like it")}</button></>}
                      </p>
                    );
                  })()}
                  <p className={c.role === "insists" ? "somm-quote" : "small"} style={{ margin: 0 }}>{c.why.map((x) => tr(x)).join(" ")}</p>
                  {country === "Israel" && shops.has(w.winery) && <span className="somm-badge">{tr("This producer is in Israeli supermarkets")}</span>}
                  <span className="tiny muted">{[tr("Serve at {temp}", { temp: ltr(s.temp.c) }), s.decantShort,
                    season === "summer" && w.type === "Red" ? tr("on a hot day, 15 minutes in the fridge first") : ""].filter(Boolean).join(" · ")}</span>
                  <div className="row gap-12" style={{ alignItems: "center", flexWrap: "wrap" }}>
                    {mine?.want.has(w.key)
                      ? <Link className="small gold" to="/wines?tab=want" style={{ fontWeight: 600 }}>{tr("✓ On your Want to try list")}</Link>
                      : <button className="btn small" onClick={async () => { await ensureWine(w); await ensureVintage(w.key, 0, { want: true, recommendedBy: tr("The sommelier") }); gotIt(w.key); }}>{tr("I'll get this one")}</button>}
                    {list.length > 1 && <button className="somm-next" onClick={() => setTurn((t) => ({ ...t, [c.role]: n + 1 }))}>{tr("Another wine like this")}</button>}
                    <button className="somm-next muted" onClick={() => { sayNo(c.kind); setNoes(noList()); setHidden((h) => new Set(h).add(c.kind)); setTurn((t) => ({ ...t, [c.role]: 0 })); }}>{tr("Not for me")}</button>
                  </div>
                </article>
              );
            })}
            {country && cards.some((c) => c.local) && <p className="tiny muted">{tr("Wines from {country} first: the easiest to find where you are.", { country: countryName(country) })}</p>}
            {Object.keys(noes).length > 0 && (
              <p className="tiny muted" style={{ margin: 0 }}>
                {tr("Not for you: {kinds}", { kinds: Object.keys(noes).map((id) => tr(KINDS.find((k) => k.id === id)?.name ?? id)).join(", ") })}{" "}
                {(() => {
                  const lastNo = [...hidden].pop();
                  return lastNo && noes[lastNo]
                    ? <button className="somm-next" onClick={() => { undoNo(lastNo); setNoes(noList()); setHidden((h) => { const n = new Set(h); n.delete(lastNo); return n; }); }}>{tr("Undo")}</button>
                    : <button className="somm-next" onClick={() => { clearNo(); setNoes({}); }}>{tr("Clear")}</button>;
                })()}
              </p>
            )}
            <button className="btn" onClick={reset}>{tr("Ask again")}</button>
          </section>
        ))}
      </div>
    </div>
  );
}
