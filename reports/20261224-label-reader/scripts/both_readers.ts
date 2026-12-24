import { readFileSync } from "fs";
import { expand } from "../../app/src/lib/dataset";
import { Matcher } from "../../app/src/lib/matcher";
import { matchReading, prefsFrom } from "../../app/src/lib/recognize";
const S = "./work";
const d = JSON.parse(readFileSync("../../app/public/data/wines.json", "utf8"));
const ctx = { xw: new Matcher(expand(d), d.tables.grape), priv: new Matcher([]) };
const run = (w: any[]) => matchReading(ctx, { onDevice: true, readerWords: w, wine_name: w.map((x) => x[0]).join(" ") } as any, prefsFrom({}, new Set()));
for (const [t, p] of [["bench-real.json", "pts-real.json"], ["bench-words.json", "pts-100.json"]]) {
  const T = JSON.parse(readFileSync(`${S}/${t}`, "utf8")), P = JSON.parse(readFileSync(`${S}/${p}`, "utf8"));
  const pm = new Map(P.files.map((f: string, i: number) => [f, P.log[i].words]));
  for (const cut of [60, 80, 101]) {
    let first = 0, top5 = 0, extra = 0, n = 0;
    T.files.forEach((f: string, i: number) => {
      const pw = (pm.get(f) as any[]) ?? []; n++;
      let h = run(pw);
      if ((h[0]?.score ?? 0) < cut) { extra++; h = run([...pw, ...(T.log[i].words ?? []).filter(([w, c]: any) => c >= +process.env.MC! && w.length >= +process.env.ML!)]); }
      const r = h.map((x) => x.key).indexOf("x:" + f.replace(".jpeg", ""));
      if (r === 0) first++; if (r >= 0) top5++;
    });
    console.log(t, `old reader also when best < ${cut}: right first ${first}, top 5 ${top5} of ${n}; old reader ran ${extra}`);
  }
}
