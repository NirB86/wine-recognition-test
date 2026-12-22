// How well the free in-app text reader (Tesseract) would work: its text from each test label,
// searched with the app's own search. Runs only when OCR_JSON points to the reader's output
// (made by scripts/ocr_labels.cjs), searched the way the Scan screen does (search.worker.ts matchReading); writes a report to OCR_REPORT if set.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { expand, type Dataset } from "../src/lib/dataset";
import { Matcher } from "../src/lib/matcher";
import { labelWords } from "../src/lib/text";

const OCR = process.env.OCR_JSON;

describe.runIf(!!OCR)("in-app text reader on the 100 test labels", () => {
  it("measures", () => {
    const root = join(__dirname, "..");
    const d: Dataset = JSON.parse(readFileSync(join(root, "public/data/wines.json"), "utf8"));
    const m = new Matcher(expand(d), d.tables.grape);
    const read: Record<string, { text: string; words?: [string, number][] }> = JSON.parse(readFileSync(OCR!, "utf8"));
    const MIN = Number(process.env.OCR_MIN_CONF ?? 0);
    const rows: string[] = [];
    let top1 = 0, top5 = 0, none = 0, winery = 0;
    const byId = new Map(m.entries.map((e) => [e.xid, e]));
    for (const [id, { text, words }] of Object.entries(read)) {
      const q = labelWords(words && MIN ? words.filter(([, c]) => c >= MIN).map(([w]) => w).join(" ") : text);
      const hits = q ? m.search(q, { limit: 5 }).map((h) => m.entries[h.index].xid) : [];
      const rank = hits.indexOf(Number(id));
      if (rank === 0) top1++;
      if (rank >= 0) top5++;
      if (!hits.length) none++;
      // The right producer comes first: the wine is then one tap away in that producer's list.
      if (hits.length && byId.get(hits[0])?.winery === byId.get(Number(id))?.winery) winery++;
      rows.push(`| ${id} | ${q.slice(0, 60) || "(nothing read)"} | ${rank === 0 ? "correct" : rank > 0 ? `in top 5 (#${rank + 1})` : hits.length ? "wrong" : "not found"} |`);
    }
    const n = Object.keys(read).length;
    const summary = `Words the reader is at least ${MIN}% sure of. Right wine first: ${top1}/${n}. In the top 5: ${top5}/${n}. Right producer first: ${winery}/${n}. No result: ${none}/${n}.`;
    console.log(summary);
    if (process.env.OCR_REPORT)
      writeFileSync(process.env.OCR_REPORT, `# Free in-app text reader (Tesseract) on the 100 test labels\n\n${summary}\n\n| Wine ID | Words searched | Result |\n| --- | --- | --- |\n${rows.join("\n")}\n`);
    expect(n).toBe(100);
  }, 300_000);
});
