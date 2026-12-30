// Appellations whose rules allow one grape (for a colour): that grape, whatever the list says, and the
// appellation as the region when the list names another place (a Beaune house's Chablis is from Chablis).
// Only for wines of the appellation's own country: an American "Chablis" can be any grape.
interface Rule { re: RegExp; country: string; region: string; grape: Partial<Record<string, string>> }
const W = (g: string) => ({ White: g }), R = (g: string) => ({ Red: g, "Rosé": g });
const RULES: Rule[] = [
  { re: /\bchablis\b/, country: "France", region: "Chablis", grape: W("Chardonnay") },
  { re: /\bmuscadet\b/, country: "France", region: "Muscadet", grape: W("Melon de Bourgogne") },
  { re: /\bpouilly[- ]fume\b/, country: "France", region: "Pouilly-Fumé", grape: W("Sauvignon Blanc") },
  { re: /\bcondrieu\b/, country: "France", region: "Condrieu", grape: W("Viognier") },
  { re: /\bvouvray\b/, country: "France", region: "Vouvray", grape: { White: "Chenin Blanc", Sparkling: "Chenin Blanc" } },
  { re: /\bsancerre\b/, country: "France", region: "Sancerre", grape: { White: "Sauvignon Blanc", Red: "Pinot Noir", "Rosé": "Pinot Noir" } },
  { re: /\bcornas\b/, country: "France", region: "Cornas", grape: R("Syrah/Shiraz") },
  { re: /\bbeaujolais\b/, country: "France", region: "Beaujolais", grape: { Red: "Gamay Noir", "Rosé": "Gamay Noir", White: "Chardonnay" } },
  { re: /\bbarolo\b/, country: "Italy", region: "Barolo", grape: R("Nebbiolo") },
  { re: /\bbarbaresco\b/, country: "Italy", region: "Barbaresco", grape: R("Nebbiolo") },
  { re: /\bbrunello di montalcino\b/, country: "Italy", region: "Brunello di Montalcino", grape: R("Sangiovese") },
];
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** The rule's grape and region for this wine, or null when no rule applies. */
export function appellationOf(w: { name: string; country?: string; type?: string; region?: string }): { grape: string; region: string } | null {
  const name = plain(w.name);
  const r = RULES.find((x) => x.country === w.country && x.re.test(name));
  const grape = r && w.type ? r.grape[w.type] : undefined;
  if (!r || !grape) return null;
  const inPlace = w.region && r.re.test(plain(w.region)); // "Chablis 1er Cru 'Montmains'" stays as it is
  return { grape, region: inPlace ? w.region! : r.region };
}

/** Puts the rule's grape and region on the wine (a copy), when one applies. */
export function withAppellation<T extends { name: string; country?: string; type?: string; region?: string; grapes?: string[] }>(w: T): T {
  const a = appellationOf(w);
  return a ? { ...w, grapes: [a.grape], region: a.region } : w;
}
