// What a wine usually tastes like, for the tasting form: the grape and where it grew. Warm places
// (Chile, Australia, California, most of Spain, Israel) ripen grapes further than cool ones (Burgundy,
// the Loire, Germany, New Zealand): fuller, riper wines with softer acidity. A rule of thumb from common
// sommelier teaching, shown as a hint ("Typical"); the taster's own answer is what is saved.
import type { Feel, Through } from "./suggest";
import { grapeTannin, kindOf } from "./serving";
import { notesOf } from "./grapeNotes";
import { tr } from "./i18n";

export type Climate = "cool" | "moderate" | "warm";

const COOL_PLACE = /burgund|bourgogne|chablis|c[oô]te d'or|c[oô]te de nuits|champagne|loire|sancerre|pouilly|vouvray|muscadet|alsace|jura|savoie|beaujolais|mosel|rheingau|pfalz|nahe|franken|marlborough|central otago|martinborough|tasmania|oregon|willamette|sonoma coast|carneros|casablanca|leyda|alto adige|s[uü]dtirol|trentino|friuli|r[ií]as baixas|galicia|vinho verde|niagara|okanagan|wachau|kamptal|kremstal|english|finger lakes/i;
const WARM_PLACE = /napa|paso robles|lodi|central valley|maipo|colchagua|cachapoal|maule|mendoza|san juan|salta|barossa|mclaren|hunter|riverland|langhorne|stellenbosch|paarl|swartland|sicil|puglia|apulia|campania|sardegn|sardinia|calabria|basilicata|languedoc|roussillon|rh[oô]ne|ch[aâ]teauneuf|provence|priorat|jumilla|la mancha|toro|ribera del duero|douro|alentejo|galilee|judean|negev|samson|shomron|bekaa|santorini|peloponn/i;
const COOL_COUNTRY = new Set(["Germany", "Austria", "New Zealand", "England", "United Kingdom", "Canada", "Switzerland", "Luxembourg", "Czech Republic", "Slovenia"]);
const WARM_COUNTRY = new Set(["Chile", "Argentina", "Australia", "South Africa", "Spain", "Portugal", "Israel", "Greece", "Lebanon", "Cyprus", "Turkey", "Brazil", "Mexico", "Morocco", "Georgia", "Armenia"]);
const OLD_WORLD = new Set(["France", "Italy", "Spain", "Portugal", "Germany", "Austria", "Greece", "Hungary", "Switzerland", "Slovenia", "Croatia", "Georgia"]);

export function climateOf(country = "", region = ""): Climate {
  if (COOL_PLACE.test(region)) return "cool";
  if (WARM_PLACE.test(region)) return "warm";
  if (COOL_COUNTRY.has(country)) return "cool";
  if (WARM_COUNTRY.has(country)) return "warm";
  if (country === "United States") return /washington|new york|michigan|virginia/i.test(region) ? "moderate" : "warm"; // most of it is California
  return "moderate"; // France, Italy, Uruguay… and unknown
}

const has = (grapes: string[], re: RegExp) => grapes.some((g) => re.test(g));

export interface Expected {
  feel: Feel;
  through: Through;
  /** Up to 3 aromas to look for, already translated. */
  aromas: string[];
}

/** The usual style of this wine, or null when there is too little to go on (no colour). */
export function expectedOf(w: { type: string; grapes?: string[]; country?: string; region?: string; name?: string; body?: string; acidity?: string }): Expected | null {
  const kind = kindOf(w.type || "");
  const grapes = (w.grapes ?? []).map((g) => g.toLowerCase());
  const place = `${w.region ?? ""} ${w.name ?? ""}`;
  const climate = climateOf(w.country, place);
  const oldWorld = OLD_WORLD.has(w.country ?? "");
  const bodyN = ["very light-bodied", "light-bodied", "medium-bodied", "full-bodied", "very full-bodied"].indexOf((w.body ?? "").toLowerCase());
  const shift = climate === "warm" ? 1 : climate === "cool" ? -1 : 0;
  let feel: Feel, through: Through;

  // a red or white with no grape: too little to say how it tastes (rosé, bubbles and sweet wines go by style)
  if ((kind === "red" || kind === "white") && !grapes.length) return null;
  if (kind === "red") {
    const tannin = grapeTannin(w.grapes ?? []) ?? 2;
    const body = bodyN >= 0 ? bodyN : tannin >= 3 ? 3 : 2;
    const score = tannin + body + shift; // Pinot in Burgundy ≈ 1+1−1; Cabernet in Chile ≈ 3+3+1
    feel = score <= 2 ? "light" : score <= 4 ? "smooth" : "rich";
    through = has(grapes, /tempranillo/) && /rioja|ribera/i.test(place) ? "oak" // aged in oak barrels by tradition
      : climate === "warm" ? "ripe"
      : climate === "cool" && tannin <= 2 ? "fresh"
      : oldWorld ? "earthy" : "ripe";
  } else if (kind === "white") {
    if (has(grapes, /chardonnay/)) {
      // Chablis: unoaked and crisp; the rest of Burgundy: creamy, with oak; warm places: rich and oaky
      const chablis = /chablis/i.test(place);
      feel = chablis ? "light" : climate === "warm" ? "rich" : "smooth";
      through = chablis || climate === "cool" && !/burgund|bourgogne|c[oô]te/i.test(place) ? "fresh" : "oak";
    } else if (has(grapes, /sauvignon blanc|riesling|albari|pinot gri|grüner|gruner|verdejo|muscadet|melon|vermentino|assyrtiko|picpoul|colombard|vinho verde|alvarinho/)) {
      feel = "light"; through = climate === "warm" && !has(grapes, /riesling|assyrtiko/) ? "ripe" : "fresh";
    } else if (has(grapes, /viognier|marsanne|roussanne|s[ée]millon|grenache blanc/)) {
      feel = "rich"; through = "ripe";
    } else if (has(grapes, /chenin/)) {
      feel = climate === "cool" ? "light" : "smooth"; through = climate === "cool" ? "fresh" : "ripe";
    } else if (has(grapes, /gew[uü]rz|muscat|moscat|torront/)) {
      feel = "smooth"; through = "ripe";
    } else return null; // no grape we know: a guess from the country alone made a light semi-dry white "rich and jammy"
  } else if (kind === "rose" || kind === "sparkling") {
    feel = "light"; through = "fresh";
  } else if (kind === "sweet" || kind === "fortified") {
    feel = "rich"; through = /fino|manzanilla|amontillado|oloroso|sherry|jerez/i.test(`${w.name} ${w.type} ${w.region}`) ? "earthy" : "ripe";
  } else return null;

  const n = notesOf(kind, w.grapes ?? [], grapeTannin(w.grapes ?? []) ?? 0, Math.max(bodyN, 0), w.acidity ?? "", w.name ?? "", w.type);
  const aromas = n.aromas.slice(0, 3);
  // Chilean Cabernet and Carménère are known for a touch of mint or eucalyptus.
  const mint = tr("mint");
  if (w.country === "Chile" && has(grapes, /cabernet sauvignon|carm[eé]n[eè]re/) && !aromas.includes(mint)) aromas.splice(2, 1, mint);
  return { feel, through, aromas };
}
