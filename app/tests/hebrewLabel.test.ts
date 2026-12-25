import { describe, expect, it } from "vitest";
import { Matcher, type WineEntry } from "../src/lib/matcher";
import { matchReading, oneOff, prefsFrom } from "../src/lib/recognize";

const w = (key: string, winery: string, name: string, country: string): WineEntry =>
  ({ key, winery, name, country, region: "", type: "red", grapes: [], source: "xwines" } as unknown as WineEntry);

describe("labels with Hebrew", () => {
  it("one letter apart", () => {
    expect(oneOff("carmey", "carmel")).toBe(true);
    expect(oneOff("carme", "carmel")).toBe(true);
    expect(oneOff("barkam", "carmel")).toBe(false);
  });
  it("offers Israeli wines, not a weak foreign match", () => {
    const xw = new Matcher([
      w("a", "Domaine Latour", "Cuvée Carmen Pommard", "France"),
      w("b", "Carmel (יקבי כרמל)", "Vino Semi-Dry White", "Israel"),
      w("c", "Carmel (יקבי כרמל)", "Private Collection", "Israel"),
    ], []);
    const ctx = { xw, priv: new Matcher([], []) } as never;
    const r = { onDevice: true, hebrewSeen: true, wine_name: "", readerWords: [["CARMEY", 75], ["carmen", 70], ["Semi", 70], ["White", 70]] } as never;
    const hits = matchReading(ctx, r, prefsFrom({}, new Set()));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((h) => h.country === "Israel")).toBe(true);
    expect(hits[0].key).toBe("b");
  });
});

describe("cuvée number", () => {
  it("lifts the winery's wine with the number read (#8)", () => {
    const xw = new Matcher([
      w("a", "Bodega Finca Las Moras", "Alma Mora Pinot Gris", "Argentina"),
      w("b", "Bodega Finca Las Moras", "Dadá Art 8", "Argentina"),
      w("c", "Bodega Finca Las Moras", "Dadá Art 2", "Argentina"),
    ], []);
    const ctx = { xw, priv: new Matcher([], []) } as never;
    const r = { onDevice: true, wine_name: "", readerWords: [["FINCA", 92], ["LAS", 92], ["MORAS", 92], ["Alma", 70], ["#8", 99]] } as never;
    expect(matchReading(ctx, r, prefsFrom({}, new Set()))[0].key).toBe("b");
  });
});

import { checkWine } from "../src/lib/notWine";
describe("not a wine", () => {
  it("no guesses for a photo of feet: picture doubts it, no real words", () => {
    expect(checkWine("rm XI Pe we pas", 32, undefined, 0.001, [["rm", 60], ["XI", 70], ["Pe", 90], ["pas", 88]])).toEqual({ wine: false });
  });
  it("a doubted photo with real words still shows guesses, with a note", () => {
    expect(checkWine("FINCA LAS MORAS Chocolat", 40, undefined, 0.001, [["FINCA", 92], ["MORAS", 92], ["Chocolat", 96]])).toEqual({ wine: false, doubt: true });
  });
  it("a label saying wine is a wine whatever the picture says", () => {
    expect(checkWine("Cabernet Sauvignon", 40, undefined, 0.001, [["Cabernet", 60]]).wine).toBe(true);
  });
});
