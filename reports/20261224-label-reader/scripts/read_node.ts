import { readFileSync, readdirSync, writeFileSync } from "fs";
import * as ort from "./node_modules/onnxruntime-node";
import jpeg from "./node_modules/jpeg-js";
import { readLines, wordsOfLines, type Pixels } from "../../app/src/lib/paddleOcr";
const chars = readFileSync("../../app/public/paddle/keys.txt", "utf8").split("\n");
function shrink(p: Pixels, max: number): Pixels {
  const s = Math.min(1, max / Math.max(p.width, p.height)); if (s === 1) return p;
  const w = Math.round(p.width * s), h = Math.round(p.height * s), d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor(x / s), x1 = Math.max(x0 + 1, Math.floor((x + 1) / s)), y0 = Math.floor(y / s), y1 = Math.max(y0 + 1, Math.floor((y + 1) / s));
    for (let c = 0; c < 4; c++) { let t = 0; for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) t += p.data[(yy * p.width + xx) * 4 + c]; d[(y * w + x) * 4 + c] = t / ((y1 - y0) * (x1 - x0)); }
  }
  return { data: d, width: w, height: h };
}
(async () => {
  const det = await ort.InferenceSession.create("../../app/public/paddle/det.onnx"), rec = await ort.InferenceSession.create("../../app/public/paddle/rec.onnx");
  const run = async (m: "det" | "rec", input: Float32Array, dims: number[]) => { const s = m === "det" ? det : rec; const o = await s.run({ x: new ort.Tensor("float32", input, dims) }); const t = o[s.outputNames[0]]; return { data: t.data as Float32Array, dims: t.dims }; };
  const dir = process.argv[2]; const files = readdirSync(dir).filter((f) => f.endsWith(".jpeg")).sort(); const log: any[] = []; const t0 = Date.now();
  for (const f of files) {
    let words: [string, number][] = [];
    try { const img = jpeg.decode(readFileSync(dir + "/" + f), { useTArray: true, maxMemoryUsageInMB: 2048, maxResolutionInMP: 200 }); words = wordsOfLines(await readLines(shrink(img as any, 1600), run, chars)); } catch (e) { console.log("fail", f, String(e).slice(0, 80)); }
    log.push({ words, read: words.map((w) => w[0]).join(" "), suggestions: [] });
  }
  writeFileSync(process.argv[3], JSON.stringify({ files, log }));
  console.log("done", files.length, ((Date.now() - t0) / files.length / 1000).toFixed(2), "s each");
})();
