// The free fallback when Claude can't read a label (no key, not signed in, offline): a text reader
// that runs on the phone. It reads words, not meaning, so it is right about half the time
// (reports/20261222-ocr). Its files are served from public/ocr (scripts/copy-ocr.cjs).
import type { Worker } from "tesseract.js";
import { labelWords, yearIn } from "./text";
import type { LabelReading } from "./types";

let worker: Promise<Worker> | null = null;

function getWorker(): Promise<Worker> {
  const base = new URL(`${import.meta.env.BASE_URL}ocr/`, document.baseURI).href;
  worker ??= import("tesseract.js").then(({ createWorker }) =>
    createWorker("eng", 1, { workerPath: `${base}worker.min.js`, corePath: base, langPath: base, gzip: true }));
  worker.catch(() => (worker = null)); // try again next time
  return worker;
}

/** Read a label photo on the phone. Throws if nothing usable was read. */
export async function readLabelOnDevice(photo: Blob): Promise<LabelReading> {
  const { data } = await (await getWorker()).recognize(photo);
  const words = labelWords(data.text);
  if (!words) throw new Error("Couldn't read any words on this photo. Type the name instead.");
  return {
    producer: "", wine_name: words, vintage: yearIn(data.text), country: "", region: "",
    wine_type: "unknown", grapes: [], visible_text: [words], confidence: "low", onDevice: true,
  };
}
