import { readFileSync } from "fs";
import { expand } from "/home/user/wine-recognition-test/app/src/lib/dataset";
import { Matcher } from "/home/user/wine-recognition-test/app/src/lib/matcher";
import { matchReading, prefsFrom, PRODUCER } from "/home/user/wine-recognition-test/app/src/lib/recognize";
if (process.env.PB) PRODUCER.bonus = +process.env.PB;
import { SHORT_CAP } from "/home/user/wine-recognition-test/app/src/lib/matcher";
if (process.env.SC) SHORT_CAP.value = +process.env.SC;
const d = JSON.parse(readFileSync("public/data/wines.json", "utf8"));
const es = expand(d); const xw = new Matcher(es, d.tables.grape);
const carmel = es.filter((e) => /carmel/i.test(e.winery));
console.log("Carmel wineries:", [...new Set(carmel.map((e) => e.winery + " (" + e.country + ")"))].join("; "), "wines", carmel.length);
console.log("names with vino:", carmel.filter((e) => /vino/i.test(e.name)).map((e) => e.name));
const w = (s: string) => s.split(" ").map((t) => [t, 90] as [string, number]);
for (const read of ["CARMEL VINO ya jar yao wn 2025", "VN BULLS CARMEY awn oan pom XE om Pr ERY BE meme mr cern ty op in Sp vm gn YD yr mynd yy Luk NOW carman TOUR TiTK THC ie vines co LL HIE Tm"]) {
  console.log("\nread:", read, "\nquery:", xw.readerQuery(w(read)));
  for (const [home, hebrewSeen] of [[null, false], ["Israel", false], ["Israel", true]] as const) {
    const h = matchReading({ xw, priv: new Matcher([]) }, { onDevice: true, readerWords: w(read), wine_name: read, hebrewSeen } as any, prefsFrom({ home }, new Set()));
    console.log(" home", home, "hebrew", hebrewSeen, "->", h.slice(0, 4).map((x) => `${x.winery} | ${x.name} ${Math.round(x.score)}`).join(" ;; "));
  }
}
