// Taste levels on screen (lib/levels.ts): the card on the taste profile, and one line after saving a
// tasting ("New level: Explorer" or what's next). Quiet on purpose: no pop-ups, nothing shared.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { LEVELS, progressOf, type Need, type Progress, type Tasted } from "../lib/levels";
import { countryName, grapeName, tk, tr } from "../lib/i18n";

export function useProgress(): Progress | undefined {
  return useLiveQuery(async () => {
    const [ts, ws] = await Promise.all([db.tastings.toArray(), db.wines.toArray()]);
    const by = new Map(ws.map((w) => [w.key, w]));
    const list: Tasted[] = ts.flatMap((t) => {
      const w = by.get(t.wineKey);
      return w ? [{ wineKey: t.wineKey, type: w.type, grapes: w.grapes ?? [], country: w.country, date: t.date, aromas: t.aromas ?? [] }] : [];
    });
    return progressOf(list);
  }, []);
}

const NEED_NAMES: Record<Need, string> = {
  wines: tk("Different wines"), grapes: tk("Grapes"), countries: tk("Countries"), styles: tk("Styles"),
  noted: tk("Tastings with 2+ aromas noted"), months: tk("Months with tastings"),
};

export function hintText(h: NonNullable<Progress["hint"]>): string {
  if (h.kind === "grapes" && h.what) return tr("Next step: taste a {grape}", { grape: grapeName(h.what) });
  if (h.kind === "countries" && h.what) return tr("Next step: a wine from {country}", { country: countryName(h.what) });
  if (h.kind === "styles" && h.what) return tr("Next step: a {style} wine", { style: tr(h.what).toLowerCase() });
  if (h.kind === "noted") return tr("Next step: note two or more aromas when you taste");
  if (h.kind === "months") return tr("Levels take time: keep tasting next month");
  return tr("Next step: taste a wine you haven't had");
}

export function LevelCard() {
  const p = useProgress();
  if (!p) return null;
  const n = p.level?.n ?? 0;
  return (
    <section className="level-card stack gap-12" aria-labelledby="h-level">
      <div className="row gap-12" style={{ alignItems: "center" }}>
        <span className="level-badge" aria-hidden="true">{n}</span>
        <div className="stack" style={{ gap: 2 }}>
          <span className="caps">{tr("Level {n} of {of}", { n, of: LEVELS.length })}</span>
          <h2 id="h-level" style={{ margin: 0 }}>{p.level ? tr(p.level.name) : tr("No level yet")}</h2>
        </div>
      </div>
      {p.next ? (
        <div className="stack gap-8">
          <span className="small" style={{ fontWeight: 600 }}>{tr("To reach {level}:", { level: tr(p.next.name) })}</span>
          {p.steps.map((s) => (
            <div key={s.need} className="level-step">
              <span className="small">{tr(NEED_NAMES[s.need])}</span>
              <span className="level-bar" aria-hidden="true"><i style={{ width: `${(s.have / s.want) * 100}%` }} /></span>
              <span className="tiny" style={{ fontWeight: 600, color: s.have >= s.want ? "var(--green)" : "var(--muted)" }}>{s.have >= s.want ? "✓" : `${s.have}/${s.want}`}</span>
            </div>
          ))}
          {p.hint && <span className="small" style={{ color: "var(--gold)", fontWeight: 600 }}>{hintText(p.hint)}</span>}
        </div>
      ) : <span className="small">{tr("The highest level. Every tasting still makes your style % sharper.")}</span>}
      <span className="tiny muted">{n >= 2
        ? tr("Your style % is on: the more different wines you rate, the better it knows your taste.")
        : tr("At Taster (3 different wines) the app learns how well each wine fits your taste. The taste quiz gives it a head start.")}</span>
    </section>
  );
}

const SEEN = "cepage-level";
/** After saving a tasting: "New level: Explorer!" once, else what's next. */
export function LevelLine() {
  const p = useProgress();
  const [up, setUp] = useState<string | null>(null);
  useEffect(() => {
    if (!p) return;
    const n = p.level?.n ?? 0;
    const seen = Number(localStorage.getItem(SEEN) ?? "0");
    if (n > seen) { setUp(p.level!.name); localStorage.setItem(SEEN, String(n)); }
  }, [p]);
  if (!p) return null;
  if (up) return <Link to="/profile" className="small" style={{ color: "var(--green)", fontWeight: 700 }}>{tr("New level: {level}!", { level: tr(up) })} ›</Link>;
  if (!p.next || !p.hint) return null;
  return <Link to="/profile" className="tiny muted">{tr("{level} · {hint}", { level: tr(p.level?.name ?? "No level yet"), hint: hintText(p.hint) })} ›</Link>;
}
