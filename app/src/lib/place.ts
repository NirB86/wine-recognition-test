// Where a wine is from, when it was saved without a region or country (a private or shared wine). Checks, in
// order: a region named in its name or winery ("Santa Cristina Toscana Rosso": Toscana, Italy); a country
// named there; then the winery's own wines in the list, used only when they mostly agree.
import type { Draft } from "./draftWine";
import { norm } from "./normalize";

export interface Place { region: string; country: string; how: "name" | "winery" }
interface Entry { winery: string; region?: string; country?: string }

/** The share of the winery's wines that must agree: on a region to name it, on a country to name that. */
export const AGREE = { region: 0.6, country: 0.8 };

export function placeOf(winery: string, draft: Draft | null, entries: Iterable<Entry>): Place | null {
  if (draft?.region) return { region: draft.region, country: draft.country, how: "name" };
  const w = norm(winery);
  // The winery's wines: the same name, else names holding it as whole words ("Antinori" in "Marchesi Antinori").
  const exact: Entry[] = [], part: Entry[] = [];
  if (w.length >= 3) {
    const re = new RegExp(`(^| )${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( |$)`);
    for (const e of entries) {
      const k = norm(e.winery);
      if (k === w) exact.push(e);
      else if (re.test(k)) part.push(e);
    }
  }
  const mine = (exact.length ? exact : part).filter((e) => !draft?.country || e.country === draft.country);
  const most = (key: (e: Entry) => string) => {
    const n = new Map<string, number>();
    for (const e of mine) { const k = key(e); if (k) n.set(k, (n.get(k) ?? 0) + 1); }
    const [k, c] = [...n].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
    return { k, share: mine.length ? c / mine.length : 0 };
  };
  const country = most((e) => e.country ?? "");
  const region = most((e) => (e.region ? `${e.region}|${e.country ?? ""}` : ""));
  if (region.k && region.share >= AGREE.region) {
    const [r, c] = region.k.split("|");
    return { region: r, country: c, how: draft?.country ? "name" : "winery" };
  }
  if (draft?.country) return { region: "", country: draft.country, how: "name" };
  if (country.k && country.share >= AGREE.country) return { region: "", country: country.k, how: "winery" };
  return null;
}
