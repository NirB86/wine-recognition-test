// The first scan on a new phone used to wait for the label reader (28 MB) and the bottle check (3.5 MB) to
// download, then to start. Now their files download quietly in the background a few seconds after the app
// opens (into the phone's cache, as the first scan would; not on data saver or a slow line), and the reader
// starts the moment the camera opens, while the bottle is still being aimed at.
import { relaxedSimd, simd } from "wasm-feature-detect";
import { warmReader } from "./paddleClient";
import { warmBottleCheck } from "./bottleCheck";

let scanning = false; // a scan has started: it fetches what it needs itself
/** Called when a scan starts (lib/paddleClient.ts): the background download stops, not to fetch twice. */
export const scanStarted = () => { scanning = true; };

const base = () => new URL(import.meta.env.BASE_URL, document.baseURI).href;

async function scanFiles(): Promise<string[]> {
  const b = base();
  // The Hebrew reader takes the fastest build of its engine this phone can run.
  const core = (await relaxedSimd().catch(() => false)) ? "relaxedsimd-lstm" : (await simd().catch(() => false)) ? "simd-lstm" : "lstm";
  return [
    ...["det.onnx", "rec.onnx", "keys.txt", "ort-wasm-simd-threaded.wasm"].map((f) => `${b}paddle/${f}`),
    ...["model.json", "weights.bin"].map((f) => `${b}bottle-model/${f}`),
    ...["worker.min.js", "eng.traineddata.gz", "heb.traineddata.gz", `tesseract-core-${core}.wasm.js`].map((f) => `${b}ocr/${f}`),
  ];
}

type Conn = { saveData?: boolean; effectiveType?: string };
const slowOrSaving = () => {
  const c = (navigator as Navigator & { connection?: Conn }).connection;
  return !!c && (c.saveData === true || /(^|-)2g$/.test(c.effectiveType ?? ""));
};

/** Download the scan's files into the cache, one at a time, unless they're there already. */
export async function prefetchScanFiles() {
  if (slowOrSaving() || !("caches" in window) || !("serviceWorker" in navigator)) return;
  // Only through the app's service worker, which keeps them (the browser's own cache would drop them).
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) {
    await new Promise<void>((ok) => {
      navigator.serviceWorker.addEventListener("controllerchange", () => ok(), { once: true });
      setTimeout(ok, 20_000);
    });
    if (!navigator.serviceWorker.controller) return;
  }
  for (const url of await scanFiles()) {
    if (slowOrSaving() || scanning) return;
    if (await caches.match(url).catch(() => undefined)) continue;
    try {
      const r = await fetch(url, { priority: "low" } as RequestInit);
      await r.arrayBuffer(); // read to the end, so the whole file is kept
    } catch { return; } // offline: the first scan will fetch them
  }
}

/** Start the app's background download once it has settled (after the wine list, which matters first). */
export function startPrefetch() {
  const go = () => void prefetchScanFiles().catch(() => {});
  const later = (f: () => void) => ("requestIdleCallback" in window ? (window as Window & { requestIdleCallback: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback(f, { timeout: 8000 }) : setTimeout(f, 3000));
  setTimeout(() => later(go), 4000);
}

/** The camera is open: start the reader and the bottle check now, so they're ready when the photo is. */
export function warmScan() {
  scanning = true;
  warmReader();
  warmBottleCheck();
}
