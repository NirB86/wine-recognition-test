// The free fallback when Claude can't read a label (no key, not signed in, offline): a text reader
// that runs on the phone. It reads words, not meaning, so it is right about half the time
// (reports/20261222-ocr). Its files are served from public/ocr (scripts/copy-ocr.cjs).
import type { Worker } from "tesseract.js";
import { shrinkImage } from "./ai";
import { labelWords, yearIn } from "./text";
import type { LabelReading } from "./types";

let worker: Promise<Worker> | null = null;
/** Progress for the screen: what the reader is doing, and how far (0-1). */
type Progress = (stage: "loading" | "reading", share: number) => void;
let report: Progress = () => {};

function getWorker(): Promise<Worker> {
  const base = new URL(`${import.meta.env.BASE_URL}ocr/`, document.baseURI).href;
  worker ??= import("tesseract.js").then(({ createWorker }) =>
    createWorker("eng", 1, {
      workerPath: `${base}worker.min.js`, corePath: base, langPath: base, gzip: true,
      logger: (m: { status: string; progress: number }) => report(m.status === "recognizing text" ? "reading" : "loading", m.progress ?? 0),
    }));
  worker.catch(() => (worker = null)); // try again next time
  return worker;
}

/** Stop the reader (it may be stuck: iPhones can starve it of memory), so the next try starts fresh. */
function reset() {
  const w = worker;
  worker = null;
  w?.then((x) => x.terminate()).catch(() => {});
}

/** Read a label photo on the phone. Throws if nothing usable was read, or after a minute. */
export async function readLabelOnDevice(photo: Blob, onProgress: Progress = () => {}): Promise<LabelReading> {
  report = onProgress;
  // A smaller picture: plenty for label text, and much lighter for a phone's memory.
  const small = await shrinkImage(photo, 1100).catch(() => photo);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => {
    timer = setTimeout(() => {
      reset();
      rej(new Error("Couldn't read the label on this phone in time. Type the name instead, or try a closer photo."));
    }, 60_000);
  });
  try {
    const { data } = await Promise.race([getWorker().then((w) => w.recognize(small)), timeout]);
    const words = labelWords(data.text);
    if (!words) throw new Error("Couldn't read any words on this photo. Type the name instead.");
    return {
      producer: "", wine_name: words, vintage: yearIn(data.text), country: "", region: "",
      wine_type: "unknown", grapes: [], visible_text: [words], confidence: "low", onDevice: true,
    };
  } finally {
    clearTimeout(timer);
    report = () => {};
  }
}
