// The phone reader's helpers: noise filter, picture treatment, scan log totals and spreadsheet.
import { describe, expect, it } from "vitest";
import { Matcher, type WineEntry } from "../src/lib/matcher";
import { stretchGrey } from "../src/lib/ocr";
import { summarise, toCsv, type ScanEntry } from "../src/lib/scanLog";

const wine = (i: number, winery: string, name: string): WineEntry =>
  ({ key: `x:${i}`, xid: i, name, winery, region: "", country: "", type: "Red", grapes: [], vintages: [] }) as unknown as WineEntry;

describe("readerQuery", () => {
  const m = new Matcher([wine(1, "Domaine Leflaive", "Puligny-Montrachet"), wine(2, "Lake Chalice", "Marlborough Sauvignon Blanc")]);
  it("keeps listed words, drops noise, keeps near-misses for the search to correct", () => {
    const q = m.readerQuery([["We", 40], ["ea", 30], ["fll", 20], ["LAKE", 90], ["CHALIGE", 70], ["Marlborough", 85], ["xqzt", 90]]).split(" ");
    expect(q).toEqual(expect.arrayContaining(["lake", "chalige", "marlborough"]));
    expect(q).not.toContain("we");
    expect(q).not.toContain("fll");
    expect(q).not.toContain("xqzt");
  });
  it("finds the wine from the cleaned words", () => {
    const q = m.readerQuery([["DOMAINE", 80], ["LEFLAIVF", 60], ["Es", 20], ["PULIGNY", 75]]);
    expect(m.entries[m.search(q)[0].index].xid).toBe(1);
  });
});

describe("stretchGrey", () => {
  it("makes a dull picture span black to white", () => {
    const px = new Uint8ClampedArray(400 * 4);
    for (let i = 0; i < 400; i++) px.set([100 + (i % 50), 100 + (i % 50), 100 + (i % 50), 255], i * 4);
    stretchGrey(px);
    const ys = [...px.filter((_, i) => i % 4 === 0)];
    expect(Math.min(...ys)).toBe(0);
    expect(Math.max(...ys)).toBe(255);
  });
});

describe("scan log", () => {
  const e = (o: Partial<ScanEntry>): ScanEntry => ({ id: Math.random().toString(), at: "2026-12-22T10:00:00Z", source: "camera", reader: "phone", read: "lake chalice", vintage: null, suggestions: [{ key: "x:2", name: "Lake Chalice, \"Raptor\"", score: 88 }], outcome: "pending", totalMs: 4000, ...o });
  const log = [e({ outcome: "picked", rank: 1 }), e({ outcome: "picked", rank: 3, totalMs: 6000 }), e({ outcome: "private" }), e({ outcome: "left", totalMs: 2000 })];
  it("totals", () => {
    expect(summarise(log)).toEqual({ scans: 4, first: 1, top5: 2, missed: 1, left: 1, medianSec: 4 });
  });
  it("writes a spreadsheet with quoted text", () => {
    const csv = toCsv(log).split("\n");
    expect(csv).toHaveLength(5);
    expect(csv[1]).toContain('"Lake Chalice, ""Raptor"""');
  });
});
