// What the app learns from confirmed scans, kept on the phone: the words read on each label (lib/learned.ts,
// handed to the search) and what the label looks like (lib/labelPrint.ts).
import { db, getSetting, setSetting } from "./db";
import { lookAlike, printOf, queryOf, type LabelPrint, type Prints } from "./labelPrint";
import { labelWords, learn, mergeLearned, type Learned } from "./learned";

export const myLearned = () => getSetting<Learned>("learnedWords", {});

/** "Yes, this one": remember the words read on this label for this wine. */
export async function rememberLabel(key: string, words: [string, number][]) {
  const w = labelWords(words);
  if (w.length < 2) return;
  await setSetting("learnedWords", learn(await myLearned(), key, w));
  await sendLearned();
}

/** Your learning and the shared learning (community.sql label_words), to the search worker. */
export async function sendLearned() {
  const [mine, shared] = await Promise.all([myLearned(), getSetting<Learned>("sharedLearned", {})]);
  const { search } = await import("./searchClient");
  await search.setLearned(mergeLearned(mine, shared)).catch(() => {});
}

// Label pictures (lib/labelPrint.ts): kept on the phone only (kv "labelPrints"), never shared.
const PRINTS_KEPT = 3;
export const myPrints = () => getSetting<Prints>("labelPrints", {});

async function pixels(blob: Blob): Promise<{ data: Uint8ClampedArray; w: number; h: number } | null> {
  try {
    const bmp = await createImageBitmap(blob);
    const s = Math.min(1, 256 / Math.max(bmp.width, bmp.height));
    const w = Math.max(16, Math.round(bmp.width * s)), h = Math.max(16, Math.round(bmp.height * s));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d", { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    return { data: g.getImageData(0, 0, w, h).data, w, h };
  } catch {
    return null; // not an image the browser can read: no picture match, words only
  }
}

/** The prints of a photo being scanned, at each framing. */
export async function photoPrints(blob: Blob): Promise<LabelPrint[] | null> {
  const p = await pixels(blob);
  return p ? queryOf(p.data, p.w, p.h) : null;
}

/** "Yes, this one": keep what this label looks like. */
export async function rememberPicture(key: string, blob: Blob) {
  const p = await pixels(blob);
  if (!p) return;
  const all = await myPrints();
  await setSetting("labelPrints", { ...all, [key]: [printOf(p.data, p.w, p.h), ...(all[key] ?? [])].slice(0, PRINTS_KEPT) });
}

/** The wine whose saved label this photo looks like, if one clearly does. */
export async function seenPicture(photo: LabelPrint[] | null): Promise<{ key: string; like: number } | null> {
  if (!photo) return null;
  const all = await myPrints();
  return Object.keys(all).length ? lookAlike(photo, all) : null;
}

/** Wines saved before this existed: their label photos, fingerprinted once, a few at a time. */
export async function printSavedLabels(max = 40) {
  const all = await myPrints();
  const todo = (await db.wines.toArray()).filter((w) => w.labelPhotoId && !all[w.key]).slice(0, max);
  if (!todo.length) return;
  const add: Prints = {};
  for (const w of todo) {
    const photo = await db.photos.get(w.labelPhotoId!);
    const p = photo && (await pixels(photo.blob));
    if (p) add[w.key] = [printOf(p.data, p.w, p.h)];
  }
  await setSetting("labelPrints", { ...(await myPrints()), ...add });
}
