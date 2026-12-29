// "How was it?": the day after you tapped "I'll get this one" on a sommelier pick, one tap on the stars
// rates it. The rating feeds "Made for you" (lib/sommelier tasteScore), and a low one also counts as
// "not for me" for that kind of wine.
import { useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db, ensureVintage, now, today, uid } from "../lib/db";
import { ratingWord, type Tasting } from "../lib/types";
import { tr } from "../lib/i18n";
import { kindOfWine } from "../lib/sommelier";
import { dueGot, forgetGot, sayNo, snoozeGot } from "../lib/sommMemory";
import type { StoredWine } from "../lib/types";

export function HowWasIt() {
  const [rev, setRev] = useState(0);
  const [saved, setSaved] = useState<{ w: StoredWine; t: Tasting } | null>(null);
  const due = useLiveQuery(async () => {
    const rated = new Set((await db.tastings.toArray()).filter((t) => t.rating > 0).map((t) => t.wineKey));
    const g = dueGot(rated);
    const w = g && (await db.wines.get(g.key));
    if (g && !w) forgetGot(g.key); // the wine was deleted: nothing to ask
    return w ?? null;
  }, [rev]);
  const w = saved?.w ?? due;
  if (!w) return null;

  async function rate(n: number) {
    const wine = w!;
    await ensureVintage(wine.key, 0, { want: false });
    const t: Tasting = saved
      ? { ...saved.t, rating: n, updatedAt: now() }
      : { id: uid(), wineKey: wine.key, year: 0, date: today(), rating: n, aromas: [], palate: {}, photoIds: [], complete: false, createdAt: now(), updatedAt: now() };
    await db.tastings.put(t);
    // a low rating: the sommelier pushes that kind less (only when the grape says what kind it is)
    const k = kindOfWine(wine);
    if (!saved && n <= 2 && k && (!k.grape || wine.grapes?.length)) sayNo(k.id);
    forgetGot(wine.key);
    setSaved({ w: wine, t });
  }
  const current = saved?.t.rating ?? 0;
  return (
    <div className="quick-rate how-was-it" role="group" aria-label={tr("How was it?")}>
      <span className="eyebrow">{tr("The sommelier asks")}</span>
      <span className="quick-rate-q">
        {saved ? <><b>{tr("Thanks, the sommelier will remember.")}</b> ★ {current} {tr(ratingWord(current))}</>
          : <>{tr("How was it?")} <b><bdi>{w.winery}</bdi> · <bdi>{w.name}</bdi></b></>}
      </span>
      <div className="quick-stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} className={n <= current ? "on" : ""} aria-label={tr("{n} stars", { n })} aria-pressed={n === current} onClick={() => rate(n)}>★</button>
        ))}
      </div>
      {saved
        ? <Link className="quick-rate-more" to={`/wine/${encodeURIComponent(w.key)}/taste?id=${saved.t.id}`}>{tr("Add notes: aromas, food, photo")} ›</Link>
        : (
          <div className="row gap-16">
            <button className="somm-next" onClick={() => { snoozeGot(w.key); setRev((r) => r + 1); }}>{tr("Not opened yet")}</button>
            <button className="somm-next" onClick={() => { forgetGot(w.key); setRev((r) => r + 1); }}>{tr("Didn't get it")}</button>
          </div>
        )}
    </div>
  );
}
