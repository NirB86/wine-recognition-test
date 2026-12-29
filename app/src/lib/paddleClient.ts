// Asks the label reader's worker (lib/paddle.worker.ts) to read a picture.
import type { Line } from "./paddleOcr";
import { scanStarted } from "./warmup";

let worker: Worker | null = null;
let next = 0;
const waiting = new Map<number, { ok: (l: Line[]) => void; fail: (e: Error) => void }>();

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL("./paddle.worker.ts", import.meta.url), { type: "module" });
  w.onmessage = (e: MessageEvent<{ id: number; lines?: Line[]; error?: string }>) => {
    const p = waiting.get(e.data.id);
    waiting.delete(e.data.id);
    if (e.data.error) p?.fail(new Error(e.data.error));
    else p?.ok(e.data.lines ?? []);
  };
  w.onerror = () => {
    for (const p of waiting.values()) p.fail(new Error("The label reader stopped."));
    waiting.clear();
    worker = null;
  };
  return (worker = w);
}

/** Every line of text on the picture, read by the label reader. Rejects if its files can't load. */
export function readPicture(image: ImageData): Promise<Line[]> {
  const base = new URL(`${import.meta.env.BASE_URL}paddle/`, document.baseURI).href;
  const id = ++next;
  scanStarted();
  return new Promise((ok, fail) => {
    waiting.set(id, { ok, fail });
    getWorker().postMessage({ id, base, image });
  });
}

/** Start the reader (load its files and models) without reading anything: the camera has just opened. */
export function warmReader() {
  const base = new URL(`${import.meta.env.BASE_URL}paddle/`, document.baseURI).href;
  const id = ++next;
  waiting.set(id, { ok: () => {}, fail: () => {} });
  getWorker().postMessage({ id, base });
}
