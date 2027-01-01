// The alcohol printed on a label ("12% vol", "Alc. 13,5% by vol", "14.5 % alc"), for a wine saved from a scan.
// Only a number tied to "vol" or "alc" is taken: "100% Cabernet Sauvignon" or "85% Merlot" are not alcohol.
const NEAR = /(?:alc\w*\.?\s*:?\s*)?(\d{1,2}(?:[.,]\d{1,2})?)\s*%\s*(?:alc\w*\.?\s*)?(?:(?:by\s+)?vol\w*|alc\w*)/gi;
const BEFORE = /alc\w*\.?\s*:?\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*%/gi;

export function abvOf(text: string): number | null {
  for (const re of [NEAR, BEFORE]) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      const n = Number(m[1].replace(",", "."));
      if (n >= 4.5 && n <= 23) return n;
    }
  }
  return null;
}
