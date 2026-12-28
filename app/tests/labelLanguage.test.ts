import { describe, expect, it } from "vitest";
import { languageHints, looksHebrew } from "../src/lib/labelLanguage";
import { Matcher, type WineEntry } from "../src/lib/matcher";
import { matchReading, prefsFrom } from "../src/lib/recognize";

const w = (s: string, c = 90) => s.split(" ").map((t) => [t, c] as [string, number]);

describe("the label's language", () => {
  it("points to a country from words only that language uses", () => {
    expect(languageHints(w("Weingut Felix Riesling trocken")).get("Germany")).toBeCloseTo(2 / 3);
    expect(languageHints(w("Denominazione di Origine Controllata imbottigliato")).get("Italy")).toBe(1);
    expect(languageHints(w("Vinho do Douro engarrafado")).get("Portugal")).toBeCloseTo(2 / 3);
  });
  it("says nothing from grape names or English", () => {
    expect(languageHints(w("Sauvignon Blanc Marlborough")).size).toBe(0);
    expect(languageHints(w("Pinot Bianco Old Vines Reserve")).size).toBe(0);
  });
  it("takes Hebrew letters as Israel, but not one stray word", () => {
    expect(looksHebrew([["לבן", 88], ["יבש", 90]])).toBe(true);
    expect(looksHebrew([["לבן", 88]])).toBe(false);
    expect(looksHebrew([["לבן", 40], ["יבש", 50]])).toBe(false);
    expect(languageHints([], true).get("Israel")).toBe(1);
  });
});

describe("the producer read in full comes first", () => {
  const e = (key: string, winery: string, name: string, country: string): WineEntry =>
    ({ key, source: "xwines", winery, name, country, region: "", type: "White", grapes: [], vintages: [] });
  const list = [
    e("x:1", "Carmel (יקבי כרמל)", "Private Collection Chardonnay", "Israel"),
    e("x:2", "Carmel (יקבי כרמל)", "Selected Emerald Riesling", "Israel"),
    e("x:3", "Yao Family Wines", "Yao Ming Cabernet Sauvignon", "United States"),
    e("x:4", "Jaro", "Jaros", "Spain"),
    e("x:5", "See Ya Later Ranch", "Ping Meritage", "Canada"),
    ...Array.from({ length: 400 }, (_, i) => e(`x:${10 + i}`, `Producer ${i}`, `Cuvee ${i}`, "France")), // a list big enough for rarity to mean something
  ];
  const ctx = { xw: new Matcher(list), priv: new Matcher([]) };
  it("CARMEL VINO with stray letters: Carmel's wines, not wines matching the strays", () => {
    const h = matchReading(ctx, { onDevice: true, readerWords: w("CARMEL VINO ya jar yao wn 2025"), wine_name: "" } as never, prefsFrom({}, new Set()));
    expect(h[0].winery).toMatch(/^Carmel/);
  });
  it("and the cuvée's words pick among them", () => {
    const h = matchReading(ctx, { onDevice: true, readerWords: w("CARMEL Emerald Riesling ya"), wine_name: "" } as never, prefsFrom({}, new Set()));
    expect(h[0].key).toBe("x:2");
  });
});

describe("label words that are also winery names don't hide the producer", () => {
  const e = (key: string, winery: string, name: string, country: string): WineEntry =>
    ({ key, source: "xwines", winery, name, country, region: "", type: "Red", grapes: [], vintages: [] });
  const list = [
    e("x:1", "Emiliana", "Coyam", "Chile"),
    e("x:2", "Emiliana", "Novas Gran Reserva Carmenere", "Chile"),
    e("x:3", "Invino", "Organic Valle Estate", "Italy"),
    e("x:4", "Feudo Antico", "Pecorino Organic", "Italy"),
    // small wineries named by words printed on many labels
    ...["Vineyards", "Valle", "Estate Organic", "Chile Vineyards", "Organic Estate"].map((w, i) => e(`x:${5 + i}`, w, `Tinto ${i}`, "Chile")),
    ...Array.from({ length: 30 }, (_, i) => e(`x:${20 + i}`, `Grape ${i} Vineyards`, `Cuvee ${i}`, "United States")),
    ...Array.from({ length: 400 }, (_, i) => e(`x:${100 + i}`, `Producer ${i}`, `Cuvee ${i}`, "France")),
  ];
  const ctx = { xw: new Matcher(list), priv: new Matcher([]) };
  it("EMILIANA among Vineyards, Valle, Estate: Emiliana's Coyam first", () => {
    const h = matchReading(ctx, { onDevice: true, readerWords: w("COYAM ORGANIC WINE ORGANICO Estate Valle Colchagua CHILE EMILIANA ORGANIC VINEYARDS"), wine_name: "" } as never, prefsFrom({}, new Set()));
    expect(h[0].key).toBe("x:1");
  });
});
