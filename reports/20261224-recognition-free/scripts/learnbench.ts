// Re-scans of labels seen before: originals read and confirmed (bench-words.json), simulated re-photos
// read again (bench-aug.json). What your cellar, learned words and label pictures add, and whether they
// ever push a wrong wine for labels never confirmed.
import { readFileSync } from "fs";
const jpeg = require("/tmp/claude-0/s/171525537392/scratchpad/printbench/node_modules/jpeg-js");
import { expand } from "/home/user/wine-recognition-test/app/src/lib/dataset";
import { Matcher } from "/home/user/wine-recognition-test/app/src/lib/matcher";
import { matchReading, prefsFrom, type ScoredEntry } from "/home/user/wine-recognition-test/app/src/lib/recognize";
import { labelWords, learn, type Learned } from "/home/user/wine-recognition-test/app/src/lib/learned";
import { printOf, queryOf, lookAlike, type Prints } from "/home/user/wine-recognition-test/app/src/lib/labelPrint";
const S = "/tmp/claude-0/s/171525537392/scratchpad", D = "/home/user/wine-recognition-test/data/XWines_Test_100_labels";
const MATCH = 80;
const d = JSON.parse(readFileSync("/home/user/wine-recognition-test/app/public/data/wines.json", "utf8"));
const entries = expand(d);
const byKey = new Map(entries.map((e) => [e.key, e]));
const xw = new Matcher(entries, d.tables.grape);
const orig = JSON.parse(readFileSync(`${S}/bench-words.json`, "utf8"));
const aug = JSON.parse(readFileSync(`${S}/bench-aug.json`, "utf8"));
const id = (f: string) => f.replace(".jpeg", "");
const dec = (p: string) => jpeg.decode(readFileSync(p), { useTArray: true, maxMemoryUsageInMB: 1024 });
const savedPrint: Prints = {}, photo: Record<string, ReturnType<typeof queryOf>> = {};
for (const f of orig.files) { const j = dec(`${D}/${f}`); savedPrint["x:" + id(f)] = [printOf(j.data, j.width, j.height)]; }
for (const f of aug.files) { const j = dec(`${S}/aug0/${f}`); photo[id(f)] = queryOf(j.data, j.width, j.height); }

function run(name: string, confirmed: (k: string) => boolean, use: { mine?: boolean; words?: boolean; picture?: boolean }) {
  let learned: Learned = {};
  const prints: Prints = {};
  orig.log.forEach((e: any, i: number) => {
    const k = "x:" + id(orig.files[i]);
    if (!confirmed(k)) return;
    if (use.words) learned = learn(learned, k, labelWords(e.words));
    if (use.picture) prints[k] = savedPrint[k];
  });
  const ctx = { xw, priv: new Matcher([]), learned, find: (k: string) => byKey.get(k) };
  const mine = new Set(use.mine ? orig.files.map((f: string) => "x:" + id(f)).filter(confirmed) : []);
  const out = { seenFirst: 0, seenTop5: 0, seenSure: 0, seenN: 0, newFirst: 0, newTop5: 0, newN: 0, wrongSure: 0 };
  aug.log.forEach((e: any, i: number) => {
    const want = "x:" + id(aug.files[i]);
    let h: ScoredEntry[] = matchReading(ctx, { onDevice: true, readerWords: e.words, wine_name: e.read } as any, prefsFrom({}, mine));
    if (use.picture) {
      const seen = lookAlike(photo[id(aug.files[i])], prints);
      if (seen) {
        const at = h.findIndex((x) => x.key === seen.key);
        if (at >= 0) h = h.map((x, j) => (j === at ? { ...x, score: Math.min(100, x.score + 12) } : x)).sort((a, b) => b.score - a.score);
        else h = [...h, { ...byKey.get(seen.key)!, score: MATCH - 1, recall: 0 }].sort((a, b) => b.score - a.score).slice(0, Math.max(5, h.length));
      }
    }
    const r = h.findIndex((x) => x.key === want);
    const sure = h[0] && h[0].score >= MATCH;
    if (sure && h[0].key !== want) out.wrongSure++;
    if (confirmed(want)) { out.seenN++; if (r === 0) out.seenFirst++; if (r >= 0) out.seenTop5++; if (r === 0 && sure) out.seenSure++; }
    else { out.newN++; if (r === 0) out.newFirst++; if (r >= 0) out.newTop5++; }
  });
  console.log(`${name.padEnd(44)} seen before: first ${out.seenFirst}/${out.seenN}, top 5 ${out.seenTop5}, taken as sure ${out.seenSure} | never seen: first ${out.newFirst}/${out.newN}, top 5 ${out.newTop5} | sure but wrong ${out.wrongSure}`);
}
const all = () => true, half = (k: string) => orig.files.indexOf(k.slice(2) + ".jpeg") % 2 === 0;
for (const [label, conf] of [["all 100 confirmed", all], ["every other one confirmed", half]] as const) {
  console.log(`-- ${label}`);
  run("words read only (before)", conf, {});
  run("+ in your cellar", conf, { mine: true });
  run("+ learned words", conf, { mine: true, words: true });
  run("+ label picture", conf, { mine: true, picture: true });
  run("+ learned words + label picture", conf, { mine: true, words: true, picture: true });
}
