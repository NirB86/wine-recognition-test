// The glass on Home: one shape per kind of wine, and the wine inside it as a polygon.
// Each bowl is the left half drawn as one cubic curve from the rim down to the stem (in a 220×290 box),
// mirrored for the right half. Shapes morph by mixing their numbers, so switching wine reshapes the glass.
import { tk } from "./i18n";
import { styleOf } from "./tasting";

export type GlassKind = "red" | "white" | "rose" | "sparkling" | "dessert";

export interface GlassShape {
  name: string;
  why: string;
  /** Rim (x, y), two control points, bottom of the bowl (x, y): the left half. */
  c: number[];
  base: number;
}

export const GLASSES: Record<GlassKind, GlassShape> = {
  red: { name: tk("A Bordeaux glass"), why: tk("A wide bowl lets a red breathe."), c: [44, 34, 8, 112, 36, 186, 110, 190], base: 54 },
  white: { name: tk("A white wine glass"), why: tk("A smaller bowl keeps a white cool and fresh."), c: [64, 40, 48, 122, 66, 176, 110, 180], base: 46 },
  rose: { name: tk("A rosé glass"), why: tk("A flared rim brings the fruit forward."), c: [52, 36, 74, 92, 52, 172, 110, 178], base: 46 },
  sparkling: { name: tk("A flute"), why: tk("Tall and narrow, so the bubbles last."), c: [86, 22, 78, 128, 92, 196, 110, 200], base: 40 },
  dessert: { name: tk("A dessert glass"), why: tk("A small glass for a small, sweet pour."), c: [80, 96, 64, 150, 82, 188, 110, 190], base: 40 },
};

/** Which glass suits a wine. Orange wine goes in a white wine glass; port and dessert wines in a small one. */
export function glassFor(type: string, grapes: string[] = []): GlassKind {
  const s = styleOf(type, grapes);
  return s === "sparkling" ? "sparkling" : s === "sweet" || s === "fortified" ? "dessert" : s === "rose" ? "rose" : s === "white" || s === "orange" ? "white" : "red";
}

/** The colour of the wine itself. */
export function liquidColour(type: string, grapes: string[] = []): string {
  const s = styleOf(type, grapes);
  return ({ red: "#6e0f1e", white: "#e2c964", rose: "#ef9a93", orange: "#d98a3a", sparkling: "#ecd889", sweet: "#c98420", fortified: "#5a1a12" } as const)[s];
}

export type Pt = [number, number];

const bez = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};

export const mixShape = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k);

/** The bowl as a closed outline: left rim → bottom → right rim. */
export function outline(c: number[], steps = 24): Pt[] {
  const left: Pt[] = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    left.push([bez(c[0], c[2], c[4], c[6], t), bez(c[1], c[3], c[5], c[7], t)]);
  }
  const right = left.slice(0, -1).reverse().map(([x, y]) => [220 - x, y] as Pt);
  return [...left, ...right];
}

export const pathOf = (ps: Pt[]) => (ps.length ? "M" + ps.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L") : "");

/** The wine: the part of the bowl below its surface, a line through (110, level) tilted by `tilt` degrees. */
export function liquid(pts: Pt[], level: number, tilt = 0): { body: string; surface: string } {
  const s = Math.tan((tilt * Math.PI) / 180);
  const f = (p: Pt) => p[1] - (level + (p[0] - 110) * s);
  const out: Pt[] = [], cut: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], fa = f(a), fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb), p: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      out.push(p);
      cut.push(p);
    }
  }
  return { body: out.length > 2 ? pathOf(out) + " Z" : "", surface: cut.length === 2 ? pathOf(cut) : "" };
}

/** Top (a little under the rim) and bottom of where wine can be, for a shape. */
export const fillRange = (c: number[]) => ({ top: c[1] + 8, bottom: c[7] });

/**
 * Pouring to rate: how full the glass is gives the answer to "How much did you enjoy it?".
 * Four marks, as the tasting form's first question: a quarter is "Not for me", full is "Loved it".
 */
export const POUR = [
  { fill: 0.25, label: tk("Not for me"), rating: 1.5 },
  { fill: 0.5, label: tk("It was OK"), rating: 3 },
  { fill: 0.75, label: tk("Liked it"), rating: 4 },
  { fill: 1, label: tk("Loved it"), rating: 5 },
] as const;

/** The mark nearest a fill (0–1), never below the first. */
export function pourStep(fill: number): number {
  return Math.max(0, Math.min(3, Math.round(fill * 4) - 1));
}

/** The mark for a rating already given, to show it in the glass. */
export function stepOfRating(r: number | null | undefined): number | null {
  if (!r) return null;
  return r >= 4.5 ? 3 : r >= 3.5 ? 2 : r >= 2.5 ? 1 : 0;
}
