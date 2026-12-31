// The AI reader test (.github/workflows/reader-test.yml): Claude reads the 280 test photos through the
// app's own server code (src/server/claude.ts), and each reading is matched in the wine list as the app
// does. Compared: the phone alone (saved readings, tests/reader-set/sets.json), Claude alone, and the
// app's way: the phone first, Claude only when the phone isn't sure (src/lib/sureness.ts).
//   ANTHROPIC_API_KEY=... npx tsx scripts/reader_test.ts <folder of resized photos> [report.md]
import { existsSync, readFileSync, writeFileSync } from "fs";
import { handle, usage } from "../src/server/claude";
import { expand } from "../src/lib/dataset";
import { Matcher } from "../src/lib/matcher";
import { matchReading, prefsFrom } from "../src/lib/recognize";
import { aiBetter } from "../src/lib/sureness";

const [dir, reportPath = "reader-test.md"] = process.argv.slice(2);
const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";
// Price per million tokens, input and output, from the Claude pricing page (30 Dec 2026).
const PRICE: Record<string, [number, number]> = { "claude-haiku-5-5": [0.1, 0.5], "claude-sonnet-5-6": [2, 10], "claude-opus-5-5": [4, 20] };
const MAX_USD = Number(process.env.MAX_USD || 2); // no more reads once this is spent
const cost = () => {
  const [i, o] = PRICE[MODEL] ?? [4, 20];
  return (usage.input * i + usage.output * o) / 1e6;
};

type Hit = { key: string; score: number };
type Row = { set: string; file: string; truth: string; phone: Hit[]; phoneSure: boolean };
const rows: Row[] = JSON.parse(readFileSync("tests/reader-set/sets.json", "utf8"));
const d = JSON.parse(readFileSync("public/data/wines.json", "utf8"));
const wines = expand(d);
const ctx = { xw: new Matcher(wines, d.tables.grape), priv: new Matcher([]) };
const byKey = new Map(wines.map((w) => [w.key, w]));
const prefs = prefsFrom({}, new Set());

// The same wine under another entry counts as found (store brands, duplicates): same winery, a shared name word.
const n = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ");
const STOP = new Set(["vino", "vin", "wine", "wein", "tinto", "rouge", "red", "blanc", "bianco", "rosso", "the", "del", "des", "doc", "aoc"]);
const toks = (s: string) => new Set(n(s).split(/\s+/).filter((x) => x.length > 2 && !STOP.has(x)));
const glue = (s: string) => n(s).replace(/\s+/g, "").replace(/^(chateau|bodegas?|cantina|cantine|domaine|maison)/, "");
function found(key: string | undefined, truth: string): boolean {
  if (!key) return false;
  const t = (d.moved?.[truth] as string | undefined) ?? truth;
  if (key === truth || key === t) return true;
  const a = byKey.get(key), b = byKey.get(t);
  if (!a || !b) return false;
  const wa = glue(a.winery), wb = glue(b.winery);
  if (!(wa.length > 2 && wb.length > 2 && (wa.includes(wb) || wb.includes(wa)))) return false;
  const ta = toks(a.name), tb = toks(b.name);
  return !ta.size || !tb.size || [...ta].some((x) => tb.has(x));
}

const env = (k: string) => (k === "CLAUDE_MODEL" ? MODEL : process.env[k]);
const photo = (file: string) => `${dir}/${file.replace(/\.\w+$/, ".jpg")}`;
async function read(file: string) {
  const image = readFileSync(photo(file)).toString("base64");
  const res = await handle(new Request("http://test/", { method: "POST", body: JSON.stringify({ task: "label", image }) }), env);
  const body = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${body.error ?? ""}`);
  return body;
}

type Out = { row: Row; ai?: Hit[]; read?: string; raw?: unknown; error?: string };
const outs: Out[] = [];
let stopped = "";
const queue = rows.filter((r) => existsSync(photo(r.file)));
const missing = rows.length - queue.length;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let row = queue.shift(); row; row = queue.shift()) {
    if (cost() >= MAX_USD) {
      stopped ||= `Stopped at $${cost().toFixed(2)}, the limit set for this run.`;
      outs.push({ row, error: "not read: limit" });
      continue;
    }
    try {
      const r = await read(row.file);
      const h = matchReading(ctx, r, prefs);
      outs.push({ row, ai: h.slice(0, 5).map((x) => ({ key: x.key, score: x.score })), read: `${r.producer} / ${r.wine_name} / ${r.vintage ?? ""}`, raw: r });
    } catch (e) {
      outs.push({ row, error: e instanceof Error ? e.message : String(e) });
    }
    if (outs.length % 20 === 0) console.log(`${outs.length} read, $${cost().toFixed(3)}`);
  }
}));

const name = (k?: string) => {
  const w = k ? byKey.get(k) : undefined;
  return w ? `${w.winery} ${w.name}`.replace(/\|/g, "/") : "";
};
const lines: string[] = [
  `# AI reader test: ${MODEL}`, "",
  `${new Date().toISOString().slice(0, 10)}. Photos read: ${outs.filter((o) => o.ai).length} of ${rows.length}` +
    ` (${missing} photos could not be downloaded). Errors: ${outs.filter((o) => o.error).length}. ${stopped}`, "",
  "Right wine first, counting the same wine under another entry (in brackets: in the top 5).", "",
  "| Photos | Phone alone | Claude alone | App: phone, then Claude when unsure | Claude asked |",
  "| --- | --- | --- | --- | --- |",
];
const summary: Record<string, { phone: number; app: number }> = {};
for (const set of ["clear", "real", "hebrew"]) {
  const os = outs.filter((o) => o.row.set === set);
  const c = { phone: 0, phone5: 0, ai: 0, ai5: 0, app: 0, app5: 0, asked: 0 };
  for (const o of os) {
    const t = o.row.truth, ph = o.row.phone, ai = o.ai ?? [];
    // The app: the phone's list when it is sure; else Claude's when Claude scores higher (Scan.tsx).
    const app = !o.row.phoneSure && o.ai && aiBetter(ph, ai) ? ai : ph;
    if (!o.row.phoneSure) c.asked++;
    if (found(ph[0]?.key, t)) c.phone++;
    if (ph.slice(0, 5).some((x) => found(x.key, t))) c.phone5++;
    if (found(ai[0]?.key, t)) c.ai++;
    if (ai.slice(0, 5).some((x) => found(x.key, t))) c.ai5++;
    if (found(app[0]?.key, t)) c.app++;
    if (app.slice(0, 5).some((x) => found(x.key, t))) c.app5++;
  }
  summary[set] = { phone: c.phone, app: c.app };
  lines.push(`| ${set} (${os.length}) | ${c.phone} (${c.phone5}) | ${c.ai} (${c.ai5}) | ${c.app} (${c.app5}) | ${c.asked} |`);
}
const reads = Math.max(usage.calls, 1);
const gain = summary.real.app - summary.real.phone;
lines.push("",
  `Cost of this run: $${cost().toFixed(3)} for ${usage.calls} reads (${usage.input} input and ${usage.output} output tokens),` +
    ` about ${((100 * cost()) / reads).toFixed(3)} cents a read.`, "",
  `**Decision rule** (agreed beforehand): switch the AI reader on if, on the real photos, the app's way finds at least 10 more` +
    ` bottles first than the phone alone. Result: ${gain >= 0 ? "+" : ""}${gain}, so **${gain >= 10 ? "switch it on" : "keep it off"}**.`, "",
  "<details><summary>Each photo</summary>", "",
  "| Set | Photo | Right wine | Phone's first | Claude read | Claude's first |", "| --- | --- | --- | --- | --- | --- |");
for (const o of outs) {
  const ph = found(o.row.phone[0]?.key, o.row.truth) ? "✓" : name(o.row.phone[0]?.key);
  const ai = found(o.ai?.[0]?.key, o.row.truth) ? "✓" : name(o.ai?.[0]?.key);
  lines.push(`| ${o.row.set} | ${o.row.file} | ${name(o.row.truth)} | ${ph} | ${(o.read ?? o.error ?? "").replace(/\|/g, "/")} | ${ai} |`);
}
lines.push("", "</details>");
writeFileSync(reportPath, lines.join("\n"));
// Claude's readings, so the matching can be tuned again later without paying for new reads.
writeFileSync(reportPath.replace(/\.md$/, "") + "-readings.json", JSON.stringify(outs.map((o) => ({ file: o.row.file, set: o.row.set, raw: o.raw ?? null, error: o.error ?? null }))));
console.log(lines.slice(0, 16).join("\n"));
