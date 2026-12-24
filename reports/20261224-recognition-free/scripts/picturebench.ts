// Label pictures with the app's code: originals saved as confirmed labels (every other wine); simulated
// re-photos must find their own wine, and re-photos of wines never saved must find nothing.
import { readFileSync, readdirSync } from "fs";
const jpeg = require("/tmp/claude-0/s/171525537392/scratchpad/printbench/node_modules/jpeg-js");
import { printOf, queryOf, lookAlike, type Prints } from "/home/user/wine-recognition-test/app/src/lib/labelPrint";
const D = "/home/user/wine-recognition-test/data/XWines_Test_100_labels", A = "/tmp/claude-0/s/171525537392/scratchpad/printbench/aug";
const dec = (p: string) => jpeg.decode(readFileSync(p), { useTArray: true, maxMemoryUsageInMB: 1024 });
const ids = readdirSync(D).sort().map((f) => f.slice(0, -5));
const saved: Prints = {};
ids.forEach((id, i) => { if (i % 2 === 0) { const j = dec(`${D}/${id}.jpeg`); saved[id] = [printOf(j.data, j.width, j.height)]; } });
let found = 0, wrong = 0, falseFind = 0, inN = 0, outN = 0;
const t0 = Date.now();
for (const f of readdirSync(A).sort()) {
  const id = f.split("_")[0], j = dec(`${A}/${f}`);
  const r = lookAlike(queryOf(j.data, j.width, j.height), saved);
  if (id in saved) { inN++; if (r?.key === id) found++; else if (r) wrong++; }
  else { outN++; if (r) falseFind++; }
}
console.log(`saved 50 labels; re-photos found ${found}/${inN}, wrong wine ${wrong}; a wine never saved "found" ${falseFind}/${outN}; ${Date.now() - t0} ms for 300`);
