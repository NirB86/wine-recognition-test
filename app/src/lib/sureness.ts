// How sure a scan's list is, shared by the scan screen and the reader test (scripts/reader_test.ts).
/** The first wine is recognised: it scores at least min and leads the next by lead points. On 280 real phone
 * photos 74 were marked so and 67 were right; 3 of the 7 others were the same wine listed under another name. */
export const SURE = { min: 35, lead: 15 };
/** Certain: opened straight away. On 280 real phone photos 21 scored so (95+, 15 ahead), all 21 right. */
export const CERTAIN = { min: 95, lead: 15, waitMs: 1600 };
export const certainOf = (h: { score: number }[]) => !!h[0] && h[0].score >= CERTAIN.min && h[0].score - (h[1]?.score ?? 0) >= CERTAIN.lead;
export const leads = (h: { score: number }[]) => !!h[0] && h[0].score >= SURE.min && h[0].score - (h[1]?.score ?? 0) >= SURE.lead;
/** The AI reader's list replaces the phone's when it is surer: its first wine scores higher. */
export const aiBetter = (phone: { score: number }[], ai: { score: number }[]) => (ai[0]?.score ?? 0) > (phone[0]?.score ?? 0);
/** Both readers agree: the phone's first wine is also near the top of the AI reader's list (within `gap`
 * points of its first). It then stays first, at the AI's score: the AI search scores every wine higher, so
 * a higher score alone isn't a surer answer (Veuve Emille over Veuve Clicquot, Fot-li over Lustau:
 * reports/20261231-ai-misses). */
export const AGREE = { gap: 6 };
export function aiList<T extends { key: string; score: number }>(phone: T[], ai: T[]): T[] {
  if (!aiBetter(phone, ai)) return phone;
  const i = AGREE.gap ? ai.slice(0, 5).findIndex((x) => x.key === phone[0]?.key) : -1;
  if (i <= 0 || ai[i].score < ai[0].score - AGREE.gap) return ai;
  return [{ ...ai[i], score: ai[0].score }, ...ai.filter((_, k) => k !== i)];
}
/** A near tie where exactly one of the wines is yours (in your cellar, tasted or on your want list): yours.
 * People mostly scan bottles they have, and a label often leaves out what tells two wines of one winery
 * apart (E. Guigal Crozes-Hermitage: "Rouge" isn't on the label, so it tied with the Blanc). Yours then
 * leads, but is never made certain (opened by itself): the others stay on the list. */
export function preferYours<T extends { key: string; score: number }>(h: T[], mine: Set<string>): { list: T[]; yours: boolean } {
  if (!h[0] || leads(h)) return { list: h, yours: false };
  const top = h[0].score;
  const own = h.filter((x) => x.score >= top - SURE.lead && mine.has(x.key));
  if (own.length !== 1 || own[0].score < SURE.min) return { list: h, yours: false };
  const o = own[0];
  const s = Math.min(CERTAIN.min - 1, Math.max(o.score, top));
  const rest = h.filter((x) => x !== o).map((x) => ({ ...x, score: Math.min(x.score, s - SURE.lead) }));
  return { list: [{ ...o, score: s }, ...rest], yours: true };
}
/** Colour words a white or rosé carries in its name, while the red of the same wine often has none
 * ("Villa Antinori Toscana" is the red; the white says "Bianco"). */
const PALE = /\b(blanc|blanche|bianco|bianca|blanco|branco|white|weiss|weisser|rose|rosato|rosado|rosa|gris|grigio)\b/;
/** A white or rosé whose colour word was not read on the label drops behind a wine of no such word
 * that scored close to it (by `drop` points), so the unmarked red comes first. `read`: the label's words,
 * lower case without accents. */
export function unreadColour<T extends { name: string; score: number }>(h: T[], read: string, drop = 8): T[] {
  const pale = (x: T) => {
    const m = PALE.exec(x.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
    return !!m && !new RegExp(`\\b${m[1]}`).test(read);
  };
  if (!h.some(pale) || !h.some((x) => !pale(x) && x.score >= (h[0]?.score ?? 0) - drop)) return h;
  return h.map((x) => (pale(x) ? { ...x, score: x.score - drop } : x)).sort((a, b) => b.score - a.score);
}
/** Colour words on a label, to see whether the colour was read at all. */
const COLOUR = /\b(blanc|blanche|bianco|bianca|blanco|branco|white|weiss|weisser|rose|rosato|rosado|rouge|rosso|tinto|red|rot)\b/;
const KINDS = ["Red", "White", "Rosé"];
/** Red or white? When the first guesses are one winery's same wine in more than one colour and the label's
 * words name no colour, the person is asked: the best guess of each colour, red first. `read`: the label's
 * words, lower case without accents. */
export function colourChoice<T extends { winery: string; name: string; type?: string; score: number }>(h: T[], read: string, spread = 25): T[] | null {
  const top = h[0];
  if (!top || COLOUR.test(read)) return null;
  const best = new Map<string, T>();
  for (const x of h)
    if (x.winery === top.winery && x.score >= top.score - spread && x.type && KINDS.includes(x.type) && !best.has(x.type)) best.set(x.type, x);
  return best.size >= 2 ? KINDS.filter((k) => best.has(k)).map((k) => best.get(k)!) : null;
}
