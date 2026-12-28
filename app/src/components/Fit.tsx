// "Will I like it?" on screen: the match score (lib/match.ts) with its reason.
import { quizSeeds, readQuiz } from "../lib/quiz";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { fitOf, type Fit, type Rated, type Wine } from "../lib/match";
import { countryName, num, plural, tr } from "../lib/i18n";

/** Your rated wines, one per wine with its average stars, plus the taste quiz's starting guesses. */
export function useRated(): Rated[] | undefined {
  const real = useRealRated();
  return real && [...real, ...quizSeeds(readQuiz()?.answers ?? null, real.length)];
}

/** Your rated wines only. */
export function useRealRated(): Rated[] | undefined {
  return useLiveQuery(async () => {
    const [tastings, wines] = await Promise.all([db.tastings.toArray(), db.wines.toArray()]);
    const byWine = new Map<string, number[]>();
    for (const t of tastings) if (t.rating > 0) byWine.set(t.wineKey, [...(byWine.get(t.wineKey) ?? []), t.rating]);
    const out: Rated[] = [];
    for (const w of wines) {
      const rs = byWine.get(w.key);
      if (rs?.length) out.push({ key: w.key, type: w.type, grapes: w.grapes ?? [], country: w.country, region: w.region, rating: rs.reduce((a, b) => a + b, 0) / rs.length });
    }
    return out;
  }, []);
}

export function useFit(wine: Wine | undefined): Fit | null {
  const rated = useRated();
  return wine && rated ? fitOf(wine, rated) : null;
}

/** "You gave Cabernet Sauvignon ★ 4.5 (2 wines)" */
export function becauseText(b: Fit["because"][number]): string {
  if (b.kind === "quiz") return tr("From your taste quiz");
  const what = b.kind === "country" ? countryName(b.what) : b.kind === "colour" ? tr(b.what) : b.what;
  const n = plural(b.n, "1 wine", "{n} wines");
  return b.kind === "grape" ? tr("You gave {what} ★ {stars} ({n})", { what, stars: num(b.avg, 1), n })
    : b.kind === "colour" ? tr("You gave {what} wines ★ {stars} ({n})", { what: what.toLowerCase(), stars: num(b.avg, 1), n })
    : tr("You gave wines from {what} ★ {stars} ({n})", { what, stars: num(b.avg, 1), n });
}

/** Colour of the score: green when it fits well, wine red when it doesn't. */
export const fitColour = (pct: number) => (pct >= 70 ? "var(--green)" : pct >= 45 ? "var(--text)" : "var(--gold)");
