// "You may also like": the rules pick wines that follow the taster's answers, on the real wine list.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { expand, type Dataset } from "../src/lib/dataset";
import { grapeTannin } from "../src/lib/serving";
import { enjoyOf, reasonText, suggestFrom, tempTip, type TasteAnswers } from "../src/lib/suggest";

const entries = expand(JSON.parse(readFileSync(new URL("../public/data/wines.json", import.meta.url), "utf8")) as Dataset);
const find = (grape: string, country: string, type = "Red") =>
  entries.find((e) => e.type === type && e.grapes[0] === grape && e.country === country && e.body && e.acidity)!;
const none = new Set<string>();
const BODY: Record<string, number> = { "Very light-bodied": 0, "Light-bodied": 1, "Medium-bodied": 2, "Full-bodied": 3, "Very full-bodied": 4 };
const lines: string[] = [];
const run = (label: string, w: ReturnType<typeof find>, a: TasteAnswers) => {
  const out = suggestFrom(w, a, entries, none);
  lines.push(`\n### ${label}\nTasted: ${w.winery} ${w.name} (${w.grapes[0]}, ${w.country}, ${w.body}, acidity ${w.acidity})\nAnswers: ${JSON.stringify(a)}`);
  for (const s of out) lines.push(`- ${s.entry.winery} ${s.entry.name} — ${s.entry.body}, acidity ${s.entry.acidity} — ${reasonText(s.reason, s.entry)}`);
  return out;
};

describe("suggestFrom", () => {
  const cab = find("Cabernet Sauvignon", "Chile");
  const pinot = find("Pinot Noir", "France");
  const sb = find("Sauvignon Blanc", "New Zealand", "White");

  it("too harsh: softer tannins, never the same grape", () => {
    const out = run("Cabernet, harsh, not for me", cab, { rating: 1.5, feel: "harsh" });
    expect(out).toHaveLength(3);
    for (const s of out) {
      expect(s.entry.grapes[0]).not.toBe("Cabernet Sauvignon");
      expect(grapeTannin(s.entry.grapes) ?? 9).toBeLessThan(3);
    }
  });
  it("loved, rich and bold, with meat: full-bodied reds that go with meat, one of the same grape", () => {
    const out = run("Cabernet, loved, rich, meat perfect", cab, { rating: 5, feel: "rich", meal: "meat", match: "perfect" });
    expect(out[0].reason).toMatch(/Same grape/);
    for (const s of out) {
      expect(BODY[s.entry.body!]).toBeGreaterThanOrEqual(3);
      expect(s.entry.type).toBe("Red");
    }
    expect(out.slice(1).every((s) => /good with meat/.test(s.reason))).toBe(true);
  });
  it("liked light and fresh: light reds", () => {
    const out = run("Pinot Noir, liked, light", pinot, { rating: 4, feel: "light" });
    for (const s of out) expect(BODY[s.entry.body!]).toBeLessThanOrEqual(2);
  });
  it("whites stay white, and different grapes and countries", () => {
    const out = run("Sauvignon Blanc, liked, light, fish good", sb, { rating: 4, feel: "light", meal: "fish", match: "good" });
    expect(new Set(out.map((s) => s.entry.country)).size).toBe(out.length);
    for (const s of out) expect(s.entry.type).toBe("White");
  });
  it("is the same every time", () => {
    const a = suggestFrom(cab, { rating: 4, feel: "smooth" }, entries, none).map((s) => s.entry.key);
    expect(suggestFrom(cab, { rating: 4, feel: "smooth" }, entries, none).map((s) => s.entry.key)).toEqual(a);
    run("Cabernet, liked, smooth", cab, { rating: 4, feel: "smooth" });
    run("Pinot Noir, OK, rich, meat clashed", pinot, { rating: 3, feel: "rich", meal: "meat", match: "clash" });
    mkdirSync(new URL("../../reports/20261222-tasting/", import.meta.url), { recursive: true });
    writeFileSync(new URL("../../reports/20261222-tasting/suggestions.md", import.meta.url),
      "# You may also like: examples on the real wine list\n\nWritten by app/tests/suggest.test.ts.\n" + lines.join("\n") + "\n");
  });
});

describe("quick answers", () => {
  it("maps the stars to the enjoyment answer", () => {
    expect([5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 0].map(enjoyOf)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, null]);
  });
  it("gives a temperature tip only when it was off", () => {
    const best = { c: "16–18 °C", tip: "15 minutes in the fridge." };
    expect(tempTip("right", best)).toBeNull();
    expect(tempTip(undefined, best)).toBeNull();
    expect(tempTip("cold", best)).toMatch(/16–18 °C/);
    expect(tempTip("hot", best)).toMatch(/fridge/);
  });
});
