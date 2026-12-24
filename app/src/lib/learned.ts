// Learning from confirmed scans: the words read on a label you said "yes, this one" to are kept for that
// wine, so the next time that label is read (by you, or by anyone when shared) the wine comes straight up,
// however oddly the reader spelled it. Kept on the phone (kv "learnedWords"); shared through
// community.sql (label_words) when you share your wines.
import { tokens, wordSim } from "./normalize";

/** wine key -> the words read on its label, one list per confirmed scan (newest first). */
export type Learned = Record<string, string[][]>;

const KEEP = 3; // readings kept per wine
const MAX_WORDS = 40;

/** The words worth remembering from one reading: letters, three or more, read with some confidence. */
export function labelWords(words: [string, number][], minConf = 50): string[] {
  const out: string[] = [];
  for (const [text, conf] of words) {
    if (conf < minConf) continue;
    for (const t of tokens(text)) if (t.length >= 3 && !/\d/.test(t)) out.push(t);
  }
  return [...new Set(out)].slice(0, MAX_WORDS);
}

/** Add one confirmed reading. A reading almost the same as one kept already replaces it. */
export function learn(all: Learned, key: string, words: string[]): Learned {
  if (words.length < 2) return all;
  const kept = (all[key] ?? []).filter((w) => share(words, w) < 0.9 || share(w, words) < 0.9);
  return { ...all, [key]: [words, ...kept].slice(0, KEEP) };
}

/** Share of `want` found among `read` (close spellings count: the reader misreads the same way twice). */
export function share(read: string[], want: string[]): number {
  return found(read, want).share;
}

function found(read: string[], want: string[]): { share: number; words: string[] } {
  if (!want.length) return { share: 0, words: [] };
  const have = new Set(read);
  let hit = 0;
  const words: string[] = [];
  for (const w of want) {
    if (have.has(w)) { hit++; words.push(w); }
    else if (w.length >= 4 && read.some((r) => r.length >= 4 && wordSim(r, w) >= 80)) { hit += 0.8; words.push(w); }
  }
  return { share: hit / want.length, words };
}

export interface Recall { key: string; score: number; words: number }

/**
 * Wines whose label was read like this before. Needs three words in common, most of what was read the
 * last time, and one of them distinctive (`rare`: few wines use it), so a different wine sharing two or
 * three words ("oregon pinot noir", the producer's name) is not taken.
 */
export function recall(read: string[], all: Learned, rare: (w: string) => boolean = () => true, min = 0.6): Recall[] {
  if (read.length < 2) return [];
  const out: Recall[] = [];
  for (const [key, readings] of Object.entries(all)) {
    let best = 0, words = 0;
    for (const w of readings) {
      const f = found(read, w);
      const n = Math.round(f.share * w.length);
      if (n >= 3 && f.share > best && f.words.some(rare)) { best = f.share; words = n; }
    }
    if (best >= min) out.push({ key, score: Math.round(70 + 30 * best), words });
  }
  return out.sort((a, b) => b.score - a.score || b.words - a.words).slice(0, 3);
}

/** Your own learning and what others shared, together (yours first when a wine is in both). */
export function mergeLearned(mine: Learned, shared: Learned): Learned {
  const out: Learned = { ...shared };
  for (const [k, v] of Object.entries(mine)) out[k] = [...v, ...(shared[k] ?? [])].slice(0, KEEP * 2);
  return out;
}
