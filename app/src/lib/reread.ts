// The phone's text reader gets a second, enlarged read of the label when its first reading matched weakly
// (reports/20261222-reader/reread.md). These decide when, and how the two lists of suggestions combine.

export const WEAK = 30; // first reading's best match below this: read again, enlarged
export const CLEARLY = 4; // the second reading replaces the first only when its best scores at least this much higher

interface Suggestion { key: string; score: number }

export function needsReread(first: Suggestion[]): boolean {
  return (first[0]?.score ?? 0) < WEAK;
}

/** "second" when the enlarged reading wins clearly; otherwise the first reading's best stays on top and
 *  the rest of both lists follow, best first (merging fully did worse: 44 right first on the 100 labels, against 46). */
export function combine<T extends Suggestion>(first: T[], second: T[], limit = 5): { use: "first" | "second"; list: T[] } {
  if ((second[0]?.score ?? 0) >= (first[0]?.score ?? 0) + CLEARLY) return { use: "second", list: second.slice(0, limit) };
  if (!first.length) return { use: "first", list: second.slice(0, limit) };
  const seen = new Set([first[0].key]);
  const rest = [...first.slice(1), ...second].filter((x) => !seen.has(x.key) && seen.add(x.key)).sort((a, b) => b.score - a.score);
  return { use: "first", list: [first[0], ...rest].slice(0, limit) };
}
