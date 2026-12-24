// Offline recognition check: the exact words read in a browser run, matched again with the current code.
import { readFileSync, writeFileSync } from "fs";
import { expand } from "../../app/src/lib/dataset";
import { Matcher } from "../../app/src/lib/matcher";
import { matchReading, prefsFrom, BONUS, PRODUCER } from "../../app/src/lib/recognize";
if (process.env.PB) PRODUCER.bonus = +process.env.PB;
import { SHORT_CAP } from "../../app/src/lib/matcher";
import { LANGUAGE } from "../../app/src/lib/recognize";
if (process.env.LP) LANGUAGE.points = +process.env.LP;
if (process.env.SC) SHORT_CAP.value = +process.env.SC;
const S = "./work";
const d = JSON.parse(readFileSync(process.env.LIST ?? "../../app/public/data/wines.json", "utf8"));
const xw = new Matcher(expand(d), d.tables.grape);
const ctx = { xw, priv: new Matcher([]) };
export function bench(file: string, over: Partial<typeof BONUS> = {}, quiet = false) {
  Object.assign(BONUS, { mine: 3, friends: 2, pop: 3, home: 1 }, over);
  const run = JSON.parse(readFileSync(`${S}/${file}`, "utf8"));
  let first = 0, top5 = 0, agree = 0, n = 0;
  const ranks: Record<string, number> = {};
  run.log.forEach((e: any, i: number) => {
    if (!e.words) return;
    n++;
    const want = "x:" + run.files[i].replace(".jpeg", "");
    const hits = matchReading(ctx, { onDevice: true, readerWords: e.words, wine_name: e.read } as any, prefsFrom(JSON.parse(process.env.PREFS ?? "{}"), new Set())).map((h) => h.key);
    const r = hits.indexOf(want);
    ranks[run.files[i]] = r;
    if (r === 0) first++;
    if (r >= 0) top5++;
    if (hits[0] === e.suggestions[0]?.key) agree++;
  });
  if (!quiet) console.log(JSON.stringify(over), `right first ${first}, top 5 ${top5} of ${n}; same top pick as the app ${agree}`);
  return { first, top5, ranks };
}
if (require.main === module) {
  const r = bench(process.argv[2] ?? "bench-words.json", JSON.parse(process.argv[3] ?? "{}"));
  if (process.argv[4]) writeFileSync(process.argv[4], JSON.stringify(r.ranks));
}
