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
