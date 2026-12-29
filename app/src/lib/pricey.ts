// "Usually expensive": the wine list has no prices, so this goes by what a sommelier knows. Some places
// and some words on a label mean a wine that costs more than most: Champagne, Barolo, Napa Valley,
// the great Bordeaux and Burgundy villages, Grand Cru, Gran Reserva. A hint, never a price.
import { norm } from "./normalize";

// Places, as the list spells its regions (checked with the region's own name, not a part of it, so
// "Crozes-Hermitage" or "Lalande-de-Pomerol" don't count as Hermitage or Pomerol).
const PLACES = [
  "Champagne", "Napa Valley", "Barolo", "Barbaresco", "Brunello di Montalcino", "Amarone della Valpolicella",
  "Amarone della Valpolicella Classico", "Bolgheri", "Bolgheri Superiore", "Bolgheri Sassicaia", "Pauillac", "Margaux",
  "Saint-Julien", "Saint-Estèphe", "Pessac-Léognan", "Pomerol", "Saint-Émilion Grand Cru", "Côte-Rôtie", "Hermitage",
  "Meursault", "Puligny-Montrachet", "Chassagne-Montrachet", "Gevrey-Chambertin", "Vosne-Romanée", "Chambolle-Musigny",
  "Nuits-Saint-Georges", "Corton", "Corton-Charlemagne", "Montrachet", "Priorat", "Sauternes",
].map(norm);
// Words on a label (or in the region) that mean a top wine.
const WORDS: [RegExp, string][] = [
  [/\bgrand cru\b/i, "Grand Cru"],
  [/\b(premier|1er) cru\b/i, "Premier Cru"],
  [/\bgran reserva\b/i, "Gran Reserva"],
  [/\bvintage port\b|\bport\b.*\bvintage\b/i, "Vintage Port"],
  [/\baszú\b|\baszu\b/i, "Tokaji Aszú"],
  [/\bgrand vin\b/i, "Grand Vin"],
  [/\bkatzrin\b/i, "Katzrin"],
  [/\byatir forest\b/i, "Yatir Forest"],
];

/** What makes it usually expensive ("Barolo", "Grand Cru"), or null. */
export function priceyBecause(w: { region?: string; name?: string }): string | null {
  const region = w.region ?? "";
  if (region && PLACES.includes(norm(region))) return region;
  for (const [re, what] of WORDS) if (re.test(`${w.name ?? ""} ${region}`)) return what;
  return null;
}
