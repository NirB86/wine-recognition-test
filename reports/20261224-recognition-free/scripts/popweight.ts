import { readFileSync } from "fs";
import { bench } from "./offbench2";
const c: Record<string, number> = JSON.parse(readFileSync("/tmp/claude-0/s/171525537392/scratchpad/xw/counts.json", "utf8"));
for (const pop of [0, 0.5, 1, 2, 3, 4]) {
  const r = bench("bench-words.json", { pop }, true);
  let w = 0, f = 0, t5 = 0;
  for (const [file, rank] of Object.entries(r.ranks)) { const n = c[file.slice(0, -5)] ?? 0; w += n; if (rank === 0) f += n; if (rank >= 0) t5 += n; }
  console.log(`pop ${pop}: plain ${r.first}/${r.top5}; weighted by ratings: right first ${(100 * f / w).toFixed(1)}%, top 5 ${(100 * t5 / w).toFixed(1)}%`);
}
