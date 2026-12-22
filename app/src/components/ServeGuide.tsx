// "How to serve" on the wine page, and its one-line summary on the result screen.
import { serving, type ServeInput } from "../lib/serving";

const DOT: Record<string, string> = { now: "#2F5D50", soon: "#C27A1A", wait: "#3C5A8C", past: "#8C2F2B", any: "#2F5D50" };

/** bare: no heading of its own (inside a fold that already says "How to serve"). */
export function ServeGuide({ wine, bare = false }: { wine: ServeInput; bare?: boolean }) {
  const s = serving(wine);
  return (
    <section className="stack gap-16" aria-labelledby={bare ? undefined : "serve-head"} aria-label={bare ? "How to serve" : undefined}>
      {!bare && <h2 className="rule-head" id="serve-head">How to serve</h2>}
      <div className="serve-grid">
        <div><span className="caps">Serve at</span><b className="serve-big">{s.temp.c}</b><span className="tiny muted">{s.temp.tip}</span></div>
        <div><span className="caps">Glass</span><span className="small">{s.glass}</span></div>
        <div><span className="caps">Decant</span><span className="small">{s.decant ?? "No need: pour straight from the bottle."}</span></div>
      </div>

      <div className="serve-when">
        <span className="serve-dot" style={{ background: DOT[s.drink.verdict] }} aria-hidden="true" />
        <span className="small"><b>When to drink. </b>{s.drink.text}</span>
      </div>

      {s.open && <p className="small"><b>Opening. </b>{s.open}</p>}

      <div className="stack gap-8">
        <span className="caps">Pairs with</span>
        <ul className="serve-list good">{s.food.map((f) => <li key={f}>{f}</li>)}</ul>
      </div>

      <div className="stack gap-8">
        <span className="caps">Better avoid</span>
        <ul className="serve-list bad">{s.avoid.map((a) => <li key={a}>{a}</li>)}</ul>
      </div>

      <p className="small"><b>Leftovers. </b>{s.leftovers}</p>
      <p className="tiny muted">General guidance for this style and grape, from the wine list and common sommelier rules: not a tasting of this bottle.</p>
    </section>
  );
}

/** Temperature and decanting in a few words, for a folded section's title. */
export function serveShort(wine: ServeInput): string {
  const s = serving(wine);
  return [s.temp.c, s.decantShort].filter(Boolean).join(" · ");
}

/** One line for the result screen: temperature, decanting, two dishes. */
export function serveLine(wine: ServeInput): string {
  const s = serving(wine);
  return [`Serve at ${s.temp.c}`, s.decantShort, `with ${s.food.slice(0, 2).map((f) => f.charAt(0).toLowerCase() + f.slice(1)).join(" or ")}`].filter(Boolean).join(" · ");
}
