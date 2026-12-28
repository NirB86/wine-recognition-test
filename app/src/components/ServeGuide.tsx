// "How to serve" on the wine page, and its one-line summary on the result screen.
import { serving, type ServeInput } from "../lib/serving";
import { ltr, tr } from "../lib/i18n";
import { Link } from "react-router-dom";
import { glassInfo, guideGlassFor } from "../lib/glassGuide";

const DOT: Record<string, string> = { now: "#2F5D50", soon: "#C27A1A", wait: "#3C5A8C", past: "#8C2F2B", any: "#2F5D50" };

/** bare: no heading of its own (inside a fold that already says "How to serve"). */
export function ServeGuide({ wine, bare = false }: { wine: ServeInput; bare?: boolean }) {
  const s = serving(wine);
  return (
    <section className="stack gap-16" aria-labelledby={bare ? undefined : "serve-head"} aria-label={bare ? tr("How to serve") : undefined}>
      {!bare && <h2 className="rule-head" id="serve-head">{tr("How to serve")}</h2>}
      <div className="serve-grid">
        <div><span className="caps">{tr("Serve at")}</span><b className="serve-big">{ltr(s.temp.c)}</b><span className="tiny muted">{s.temp.tip}</span></div>
        <div><span className="caps">{tr("Glass")}</span><span className="small">{tr(glassInfo(guideGlassFor(wine.type, wine.grapes, wine.name)).name)}</span>
          <Link className="tiny" to={`/glasses?g=${guideGlassFor(wine.type, wine.grapes, wine.name)}`}>{tr("How much to pour, how many swirls")}</Link></div>
        <div><span className="caps">{tr("Decant")}</span><span className="small">{s.decant ?? tr("No need: pour straight from the bottle.")}</span></div>
      </div>

      <div className="stack gap-8">
        <span className="caps">{tr("What to expect")}</span>
        <div className="row gap-6" style={{ flexWrap: "wrap" }}>{s.notes.aromas.map((x) => <span key={x} className="aroma">{x}</span>)}</div>
        <span className="small"><b>{tr("Taste.")}{" "}</b>{s.notes.taste}</span>
        <span className="small"><b>{tr("On the tongue.")}{" "}</b>{s.notes.feel}</span>
      </div>

      <div className="serve-when">
        <span className="serve-dot" style={{ background: DOT[s.drink.verdict] }} aria-hidden="true" />
        <span className="small"><b>{tr("When to drink.")}{" "}</b>{s.drink.text}</span>
      </div>

      {s.open && <p className="small"><b>{tr("Opening.")}{" "}</b>{s.open}</p>}

      <div className="stack gap-8">
        <span className="caps">{tr("Pairs with")}</span>
        <ul className="serve-list good">{s.food.map((f) => <li key={f}>{f}</li>)}</ul>
      </div>

      <div className="stack gap-8">
        <span className="caps">{tr("Better avoid")}</span>
        <ul className="serve-list bad">{s.avoid.map((a) => <li key={a}>{a}</li>)}</ul>
      </div>

      <p className="small"><b>{tr("Leftovers.")}{" "}</b>{s.leftovers}</p>
      <p className="tiny muted">{tr("General guidance for this style and grape, from the wine list and common sommelier rules: not a tasting of this bottle.")}</p>
    </section>
  );
}

/** Temperature and decanting in a few words, for a folded section's title. */
export function serveShort(wine: ServeInput): string {
  const s = serving(wine);
  return [ltr(s.temp.c), s.decantShort].filter(Boolean).join(" · ");
}

/** One line for the result screen: temperature, decanting, two dishes. */
export function serveLine(wine: ServeInput): string {
  const s = serving(wine);
  return [tr("Serve at {temp}", { temp: ltr(s.temp.c) }), s.decantShort, s.food.length ? tr("with {food}", { food: s.food.slice(0, 2).map((f) => f.charAt(0).toLowerCase() + f.slice(1)).join(` ${tr("or")} `) }) : ""].filter(Boolean).join(" · ");
}
