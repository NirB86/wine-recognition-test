import { readFileSync } from "fs";
import { languageHints } from "/home/user/wine-recognition-test/app/src/lib/labelLanguage";
const d = JSON.parse(readFileSync("/home/user/wine-recognition-test/app/public/data/wines.json", "utf8"));
const idx = new Map<number, number>(d.cols.id.map((id: number, i: number) => [id, i]));
const run = JSON.parse(readFileSync(`${S()}/bench-words.json`, "utf8"));
function S() { return "/tmp/claude-0/s/171525537392/scratchpad"; }
let hinted = 0, right = 0, wrong: string[] = [];
run.log.forEach((e: any, i: number) => {
  const id = +run.files[i].replace(".jpeg", ""), country = d.tables.country[d.cols.country[idx.get(id)!]];
  const h = languageHints(e.words);
  if (!h.size) return;
  hinted++;
  const top = [...h].sort((a, b) => b[1] - a[1])[0][0];
  if (h.has(country) && h.get(country)! >= Math.max(...h.values())) right++; else wrong.push(`${country} <- ${JSON.stringify([...h])} | ${e.read.slice(0, 60)}`);
});
console.log(`language read on ${hinted} of 100 labels; pointed to the right country ${right}`); console.log(wrong.join("\n"));
