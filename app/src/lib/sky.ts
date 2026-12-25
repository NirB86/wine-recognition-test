// Your sky: every wine you tasted is a star, all on one screen (nothing to drag).
// Brighter and bigger means you loved it; the tint is its colour. Wines tasted with the same people,
// or else at the same place, are joined into a constellation named after them. Positions are worked
// out here, in a 0–1 square, the same every time for the same wines.

export interface SkyIn { key: string; name: string; type: string; rating: number | null; people?: string; place?: string }
export interface Star { key: string; x: number; y: number; size: number; tint: string; group: number }
export interface Group { label: string; kind: "people" | "place"; keys: string[]; lx: number; ly: number }

const TINT: [RegExp, string][] = [[/ros/i, "#ffc8e0"], [/white|orange/i, "#ffe9a8"], [/sparkling/i, "#fff4c8"], [/dessert|fortified|port/i, "#ffd08a"]];
export const tintOf = (type: string) => TINT.find(([re]) => re.test(type))?.[1] ?? "#ffb3a7";
export const sizeOf = (rating: number | null) => (rating ? Math.round(4 + (rating - 1) * 2.2) : 4);

const ANCHORS: [number, number][] = [[0.27, 0.26], [0.72, 0.42], [0.28, 0.66], [0.72, 0.8]];
const RX = 0.14, RY = 0.085, MAX_IN_GROUP = 7;
/** Space kept free top-right for the "Drink soon" star. */
export const SOON: [number, number] = [0.8, 0.07];
const ASPECT = 0.72; // the sky box is about 0.72 as wide as it is tall

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
const keyOf = (s?: string) => (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** Constellations: people first, then places; two wines or more each, the biggest first, four at most. */
export function groupsOf(wines: SkyIn[]): Omit<Group, "lx" | "ly">[] {
  const out: Omit<Group, "lx" | "ly">[] = [];
  const used = new Set<string>();
  for (const kind of ["people", "place"] as const) {
    const by = new Map<string, { label: string; keys: string[] }>();
    for (const w of wines) {
      const k = keyOf(w[kind]);
      if (!k || used.has(w.key)) continue;
      const g = by.get(k) ?? { label: w[kind]!.trim(), keys: [] };
      g.keys.push(w.key);
      by.set(k, g);
    }
    for (const g of [...by.values()].filter((g) => g.keys.length >= 2).sort((a, b) => b.keys.length - a.keys.length)) {
      if (out.length >= ANCHORS.length) break;
      const keys = g.keys.slice(0, MAX_IN_GROUP);
      keys.forEach((k) => used.add(k));
      out.push({ label: g.label, kind, keys });
    }
  }
  return out;
}

export function layoutSky(wines: SkyIn[]): { stars: Star[]; groups: Group[] } {
  const byKey = new Map(wines.map((w) => [w.key, w]));
  const stars: Star[] = [];
  const groups: Group[] = groupsOf(wines).map((g, gi) => {
    const [ax, ay] = ANCHORS[gi];
    g.keys.forEach((k, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / g.keys.length + (gi % 2 ? 0.4 : 0);
      const w = byKey.get(k)!;
      stars.push({ key: k, x: ax + RX * Math.cos(a), y: ay + RY * Math.sin(a), size: sizeOf(w.rating), tint: tintOf(w.type), group: gi });
    });
    return { ...g, lx: Math.max(0.04, ax - RX), ly: Math.min(0.95, ay + RY + 0.045) };
  });
  const dist = (x1: number, y1: number, x2: number, y2: number) => Math.hypot((x1 - x2) * ASPECT, y1 - y2);
  const inGroup = (x: number, y: number) => groups.some((_, gi) => {
    const [ax, ay] = ANCHORS[gi];
    return ((x - ax) / (RX + 0.08)) ** 2 + ((y - ay) / (RY + 0.08)) ** 2 < 1;
  });
  for (const w of wines) {
    if (stars.some((s) => s.key === w.key)) continue;
    let seed = hash(w.key), best: [number, number] = [0.5, 0.5], bestGap = -1;
    for (let t = 0; t < 80; t++) {
      seed = Math.imul(seed ^ (seed >>> 15), 2246822507) >>> 0;
      const x = 0.08 + ((seed & 0xffff) / 0xffff) * 0.84, y = 0.12 + ((seed >>> 16) / 0xffff) * 0.8;
      if (inGroup(x, y) || dist(x, y, SOON[0], SOON[1]) < 0.12) continue;
      const gap = Math.min(1, ...stars.map((s) => dist(x, y, s.x, s.y)));
      if (gap > bestGap) { bestGap = gap; best = [x, y]; }
      if (gap > 0.11) break;
    }
    stars.push({ key: w.key, x: best[0], y: best[1], size: sizeOf(w.rating), tint: tintOf(w.type), group: -1 });
  }
  return { stars, groups };
}
