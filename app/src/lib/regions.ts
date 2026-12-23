// "Every wine wears its homeland": colour, drawn landscape, flag and local name per region.
// The eight hand-made themes come from mockups/source/RegionHero.dc.html; every other region
// gets its country's theme, shaded per region so neighbours look different.
import { norm } from "./normalize";

export type Motif = "rows" | "cypress" | "sun" | "slope" | "hills" | "peaks" | "bubbles" | "terraces";

export interface RegionTheme {
  country: string; // in the local language, e.g. "España"
  local: string; // region in the local language, e.g. "Bourgogne"
  sub: string; // English hint, may be empty
  bg: string;
  ink: string;
  motif: Motif;
  flag: string[];
  flagDir: "row" | "column";
  /** The real flag as SVG (30 × 20), for flags that are more than stripes (flags.ts). */
  flagArt?: string;
  light?: boolean;
}

import { FLAG_ALIAS, FLAG_ART } from "./flags";

import { countryName, tr } from "./i18n";
const FR = ["#1F3A93", "#F4F1EA", "#C8102E"];
const IT = ["#1E7B46", "#F4F1EA", "#C8102E"];

const HAND: Record<string, { match: string[]; theme: RegionTheme }> = {
  burgundy: {
    match: ["bourgogne", "burgundy", "cote de beaune", "cote de nuits", "chablis", "maconnais", "cote chalonnaise",
      "gevrey chambertin", "pommard", "meursault", "puligny montrachet", "chassagne montrachet", "vosne romanee",
      "nuits saint georges", "beaune", "volnay", "mercurey", "pouilly fuisse", "hautes cotes de nuits"],
    theme: { country: "France", local: "Bourgogne", sub: "Burgundy", bg: "#4A1426", ink: "#F7ECE6", motif: "rows", flag: FR, flagDir: "row" },
  },
  champagne: {
    match: ["champagne"],
    theme: { country: "France", local: "Champagne", sub: "Champagne", bg: "#D8C48E", ink: "#2A2116", motif: "bubbles", flag: FR, flagDir: "row", light: true },
  },
  tuscany: {
    match: ["toscana", "tuscany", "chianti", "chianti classico", "bolgheri", "brunello di montalcino", "montalcino",
      "vino nobile di montepulciano", "maremma toscana", "rosso di montalcino", "morellino di scansano", "bolgheri superiore"],
    theme: { country: "Italia", local: "Toscana", sub: "Tuscany", bg: "#9A4527", ink: "#FBEFE4", motif: "cypress", flag: IT, flagDir: "row" },
  },
  rioja: {
    match: ["rioja", "rioja alta", "rioja alavesa", "rioja oriental", "rioja baja"],
    theme: { country: "España", local: "Rioja", sub: "Rioja", bg: "#8A2318", ink: "#FCEFD9", motif: "sun", flag: ["#AA151B", "#F1BF00", "#F1BF00", "#AA151B"], flagDir: "column" },
  },
  mosel: {
    match: ["mosel", "saar", "ruwer", "mosel saar ruwer", "brauneberg", "bernkastel", "piesport", "wehlen", "graach", "urzig", "erden", "trittenheim"],
    theme: { country: "Deutschland", local: "Mosel", sub: "Moselle valley", bg: "#2C3846", ink: "#EEF1F4", motif: "slope", flag: ["#1A1A1A", "#DD0000", "#FFCE00"], flagDir: "column" },
  },
  douro: {
    match: ["douro", "porto", "duriense", "port"],
    theme: { country: "Portugal", local: "Douro", sub: "Douro valley", bg: "#55233A", ink: "#F8EAF0", motif: "terraces", flag: ["#046A38", "#DA291C", "#DA291C"], flagDir: "row" },
  },
  galilee: {
    match: ["galilee", "upper galilee", "lower galilee", "golan heights", "galil"],
    theme: { country: "Israel", local: "HaGalil", sub: "Galilee", bg: "#4C5A31", ink: "#F3F1E4", motif: "hills", flag: ["#F4F1EA", "#0038B8", "#F4F1EA", "#F4F1EA", "#0038B8", "#F4F1EA"], flagDir: "column" },
  },
  mendoza: {
    match: ["mendoza", "lujan de cuyo", "uco valley", "valle de uco", "tupungato", "agrelo", "paraje altamira", "gualtallary", "maipu", "san carlos", "vista flores"],
    theme: { country: "Argentina", local: "Mendoza", sub: "Mendoza", bg: "#2B4565", ink: "#EEF3F8", motif: "peaks", flag: ["#74ACDF", "#F4F1EA", "#74ACDF"], flagDir: "column" },
  },
};
const HAND_BY_NAME = new Map<string, RegionTheme>();
for (const { match, theme } of Object.values(HAND)) for (const m of match) HAND_BY_NAME.set(m, theme);

// Country themes: local name, colour, motif, simplified striped flag.
const C: Record<string, [string, string, Motif, string[], "row" | "column"]> = {
  France: ["France", "#5A2238", "rows", FR, "row"],
  Italy: ["Italia", "#8E4A2A", "cypress", IT, "row"],
  Spain: ["España", "#7E2A1E", "sun", ["#AA151B", "#F1BF00", "#F1BF00", "#AA151B"], "column"],
  Germany: ["Deutschland", "#2F3B4A", "slope", ["#1A1A1A", "#DD0000", "#FFCE00"], "column"],
  Portugal: ["Portugal", "#5A2840", "terraces", ["#046A38", "#DA291C", "#DA291C"], "row"],
  Israel: ["Israel", "#4F5D34", "hills", ["#F4F1EA", "#0038B8", "#F4F1EA", "#F4F1EA", "#0038B8", "#F4F1EA"], "column"],
  Argentina: ["Argentina", "#2E4867", "peaks", ["#74ACDF", "#F4F1EA", "#74ACDF"], "column"],
  "United States": ["USA", "#3E3350", "sun", ["#B22234", "#F4F1EA", "#B22234", "#F4F1EA", "#B22234"], "column"],
  Australia: ["Australia", "#8A4A23", "sun", ["#012169", "#012169", "#C8102E"], "column"],
  Chile: ["Chile", "#5B2B30", "peaks", ["#F4F1EA", "#D52B1E"], "column"],
  "South Africa": ["South Africa", "#2F4A3A", "hills", ["#E03C31", "#007749", "#001489"], "column"],
  Austria: ["Österreich", "#4A3236", "slope", ["#C8102E", "#F4F1EA", "#C8102E"], "column"],
  Brazil: ["Brasil", "#2E5236", "hills", ["#009C3B", "#FFDF00", "#009C3B"], "column"],
  "New Zealand": ["Aotearoa", "#24414A", "hills", ["#012169", "#012169", "#C8102E"], "column"],
  Canada: ["Canada", "#5C2A2A", "slope", ["#D52B1E", "#F4F1EA", "#D52B1E"], "row"],
  Switzerland: ["Schweiz", "#5A2C2C", "terraces", ["#D52B1E", "#F4F1EA", "#D52B1E"], "column"],
  Greece: ["Hellas", "#24456A", "sun", ["#0D5EAF", "#F4F1EA", "#0D5EAF", "#F4F1EA", "#0D5EAF"], "column"],
  Romania: ["România", "#4A3A22", "hills", ["#002B7F", "#FCD116", "#CE1126"], "row"],
  Uruguay: ["Uruguay", "#34465E", "hills", ["#F4F1EA", "#0038A8", "#F4F1EA", "#0038A8", "#F4F1EA"], "column"],
  Mexico: ["México", "#6A3A24", "sun", ["#006847", "#F4F1EA", "#CE1126"], "row"],
  Hungary: ["Magyarország", "#5A2A30", "hills", ["#CE2939", "#F4F1EA", "#477050"], "column"],
  Georgia: ["Sakartvelo", "#5E2A2A", "peaks", ["#F4F1EA", "#E8112D", "#F4F1EA"], "row"],
  "Czech Republic": ["Česko", "#3A3F55", "hills", ["#F4F1EA", "#D7141A"], "column"],
  Bulgaria: ["Bulgaria", "#3F4A2E", "hills", ["#F4F1EA", "#00966E", "#D62612"], "column"],
  Croatia: ["Hrvatska", "#2E4458", "terraces", ["#FF0000", "#F4F1EA", "#171796"], "column"],
  Slovenia: ["Slovenija", "#34503E", "hills", ["#F4F1EA", "#005DA4", "#ED1C24"], "column"],
  Moldova: ["Moldova", "#4A3A28", "hills", ["#0046AE", "#FFD200", "#CC092F"], "row"],
  Lebanon: ["Lebanon", "#4B3A2A", "peaks", ["#ED1C24", "#F4F1EA", "#F4F1EA", "#ED1C24"], "column"],
  "United Kingdom": ["United Kingdom", "#2C3550", "hills", ["#012169", "#C8102E", "#012169"], "column"],
};

const PALETTE = ["#4A2A3A", "#3A3550", "#2E4A48", "#5A3A26", "#3E4A2E", "#4A2E2E"];
const MOTIFS: Motif[] = ["hills", "sun", "terraces", "slope", "rows", "peaks"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Lighten or darken a #rrggbb colour by `amt` (-1..1). */
function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(f);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function regionTheme(region: string | undefined, country: string | undefined): RegionTheme {
  const hand = HAND_BY_NAME.get(norm(region));
  if (hand) return { ...hand, flagArt: FLAG_ART[hand.country] ?? FLAG_ART[FLAG_ALIAS[hand.country]] };
  const h = hash(`${country}|${region}`);
  const c = C[country ?? ""];
  const [localCountry, base, motif, flag, flagDir] = c ?? [
    country ? countryName(country) : tr("Private"), PALETTE[h % PALETTE.length], MOTIFS[h % MOTIFS.length], ["#6A5860"], "row" as const,
  ];
  // The country already shows above the region name (in its own language); no English repeat.
  const sub = "";
  return {
    country: localCountry,
    local: region || (country ? countryName(country) : "") || tr("Unknown region"),
    sub,
    bg: shade(base, ((h % 7) - 3) * 0.035),
    ink: "#F5EDE6",
    motif,
    flag,
    flagDir,
    flagArt: FLAG_ART[country ?? ""],
  };
}

/** Accent colour for a wine colour (dots in lists, filters). */
export const COLOUR_DOT: Record<string, string> = {
  Red: "#8E1F3A", White: "#E8D9A0", "Rosé": "#E79AA6", Orange: "#D9822B", Sparkling: "#D8C48E",
  Dessert: "#C7922F", "Dessert/Port": "#5A1E2E", Fortified: "#5A1E2E",
};
