/** Copied or read label text on one line: no line breaks, stray symbols or very long tails. */
export function cleanPasted(text: string, max = 120): string {
  return text.replace(/[\r\n\t]+/g, " ").replace(/[^\p{L}\p{N}'&.\- ]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Words from text a reader found on a label: 2+ letters, mostly letters (drops "ee", "|", "7%"). */
export function labelWords(text: string): string {
  return cleanPasted(text, 300).split(" ").filter((w) => {
    const letters = (w.match(/\p{L}/gu) ?? []).length;
    return letters >= 2 && letters / w.length >= 0.7;
  }).join(" ");
}

/** A vintage printed in the text, if exactly one plausible year is there. */
export function yearIn(text: string): number | null {
  const now = new Date().getFullYear();
  const years = [...new Set((text.match(/\b(19[5-9]\d|20\d\d)\b/g) ?? []).map(Number))].filter((y) => y <= now + 1);
  return years.length === 1 ? years[0] : null;
}
