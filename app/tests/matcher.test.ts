// Checks the TypeScript search against the Python recognition test (../reports/*/typed.csv).
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { expand, type Dataset } from "../src/lib/dataset";
import { Matcher } from "../src/lib/matcher";

const root = join(__dirname, "..");
let m: Matcher;

function csv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const top = (q: string) => m.search(q, { limit: 5 }).map((h) => ({ id: m.entries[h.index].xid, score: h.score }));

beforeAll(() => {
  const d: Dataset = JSON.parse(readFileSync(join(root, "public/data/wines.json"), "utf8"));
  // X-Wines only: this compares the port with the Python search, which knows only X-Wines.
  const entries = expand(d).filter((e) => !e.origin);
  m = new Matcher(entries, d.tables.grape);
}, 120_000);

describe("matcher", () => {
  it("finds a full name", () => {
    expect(top("casa valduga origem merlot")[0].id).toBe(100062);
  });

  it("tolerates typos", () => {
    expect(top("sandemen rubby").map((h) => h.id)).toContain(102055);
    expect(top("niepoort primatta").map((h) => h.id)).toContain(105599);
  });

  it("does not offer a different grape as a strong match", () => {
    const hits = top("origem merlot");
    expect(hits[0].id).toBe(100062);
    expect(hits[1].score).toBeLessThan(80);
  });

  it("agrees with the Python recognition test", () => {
    const dir = join(root, "..", "reports");
    const run = readdirSync(dir).filter((f) => f.endsWith("-typed")).sort().pop()!;
    const rows = csv(readFileSync(join(dir, run, "typed.csv"), "utf8"));
    let inTop5 = 0, pyTop5 = 0, agree = 0;
    for (const r of rows) {
      const hits = top(r.query);
      const exp = +r.expected_id;
      if (hits.some((h) => h.id === exp)) inTop5++;
      if (r.expected_rank && +r.expected_rank <= 5) pyTop5++;
      // Same top result, or the Python top result ties with ours.
      const mine = hits.find((h) => h.id === +r.top1_id);
      if (hits[0]?.id === +r.top1_id || (mine && Math.abs(mine.score - hits[0].score) < 0.05)) agree++;
    }
    const n = rows.length;
    console.log(`queries ${n}: expected in top 5 ${(100 * inTop5 / n).toFixed(1)}% (Python ${(100 * pyTop5 / n).toFixed(1)}%), same top result ${(100 * agree / n).toFixed(1)}%`);
    expect(inTop5 / n).toBeGreaterThan(pyTop5 / n - 0.03);
    expect(agree / n).toBeGreaterThan(0.9);
  }, 300_000);
});
