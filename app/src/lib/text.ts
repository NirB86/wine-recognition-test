/** Copied or read label text on one line: no line breaks, stray symbols or very long tails. */
export function cleanPasted(text: string, max = 120): string {
  return text.replace(/[\r\n\t]+/g, " ").replace(/[^\p{L}\p{N}'&.\- ]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
