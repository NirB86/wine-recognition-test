// The label reader (lib/paddleOcr.ts) off the screen's thread, so the page doesn't freeze while it reads.
// Its files are in public/paddle; they download on the first scan, then come from the phone's cache.
import * as ort from "onnxruntime-web/wasm";
import { readLabel, type RunModel } from "./paddleOcr";

let ready: Promise<{ run: RunModel; chars: string[] }> | null = null;

function load(base: string) {
  ort.env.wasm.numThreads = 1; // several threads need headers GitHub Pages can't send
  ort.env.wasm.wasmPaths = { wasm: `${base}ort-wasm-simd-threaded.wasm` };
  return (async () => {
    const [det, rec, keys] = await Promise.all([
      ort.InferenceSession.create(`${base}det.onnx`),
      ort.InferenceSession.create(`${base}rec.onnx`),
      fetch(`${base}keys.txt`).then((r) => { if (!r.ok) throw new Error(`keys ${r.status}`); return r.text(); }),
    ]);
    const run: RunModel = async (model, input, dims) => {
      const s = model === "det" ? det : rec;
      const out = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", input, dims) });
      const t = out[s.outputNames[0]];
      return { data: t.data as Float32Array, dims: t.dims };
    };
    return { run, chars: keys.split("\n") };
  })();
}

self.onmessage = async (e: MessageEvent<{ id: number; base: string; image?: ImageData }>) => {
  const { id, base, image } = e.data;
  try {
    ready ??= load(base);
    ready.catch(() => (ready = null)); // try again next time
    const { run, chars } = await ready;
    if (!image) { self.postMessage({ id, lines: [] }); return; } // only asked to get ready (lib/warmup.ts)
    const lines = await readLabel(image, run, chars);
    self.postMessage({ id, lines });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
