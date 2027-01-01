import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { expand, type Dataset } from "../src/lib/dataset";
import { Matcher } from "../src/lib/matcher";
import { matchReading } from "../src/lib/recognize";
import type { LabelReading } from "../src/lib/types";

const d = JSON.parse(readFileSync("public/data/wines.json", "utf8")) as Dataset;
const ctx = { xw: new Matcher(expand(d), d.tables.grape), priv: new Matcher([], d.tables.grape) };
const prefs = { mine: new Set<string>(), friends: new Set<string>(), home: null };
const read = (producer: string, wine_name: string): LabelReading => ({
  producer, wine_name, vintage: 2014, wine_type: "red", country: "Argentina", region: "Mendoza", grapes: ["Cabernet Sauvignon"],
  visible_text: [], confidence: "high", is_wine: true,
} as unknown as LabelReading);

describe("the name the AI reader read decides a near tie", () => {
  it("Gran Mascota, not La Mascota", () => {
    const h = matchReading(ctx, read("Mascota Vineyards", "Gran Mascota Cabernet Sauvignon"), prefs);
    expect(h[0].name).toBe("Gran Mascota Cabernet Sauvignon");
    expect(h[0].score - h[1].score).toBeGreaterThanOrEqual(5);
  });
  it("La Mascota stays La Mascota", () => {
    const h = matchReading(ctx, read("Mascota Vineyards", "La Mascota Cabernet Sauvignon"), prefs);
    expect(h[0].name).toBe("La Mascota Cabernet Sauvignon");
  });
});

import { isSpirit, plausibleAbv } from "../src/lib/dataset";
import { onceEach } from "../src/lib/recognize";
describe("wine list clean-up at load", () => {
  it("spirits are not wines", () => {
    expect(isSpirit("Grappa di Nebbiolo da Barolo", 45)).toBe(true);
    expect(isSpirit("Marc d'Alsace Riesling", 48)).toBe(true);
    expect(isSpirit("Moscato d'Asti", 5)).toBe(false);
    expect(ctx.xw.entries.some((e) => /grappa/i.test(e.name))).toBe(false);
  });
  it("alcohol that can't be true is not shown", () => {
    expect(plausibleAbv("Flor do Tua Superior 17", "Red", 17)).toBeNull();
    expect(plausibleAbv("Riesling Brut", "Sparkling", 14.5)).toBeNull();
    expect(plausibleAbv("Moscatel do Douro", "White", 17)).toBe(17);
    expect(plausibleAbv("Gran Mascota Cabernet Sauvignon", "Red", 14.5)).toBe(14.5);
    expect(plausibleAbv("Vintage Port", "Dessert/Port", 20)).toBe(20);
  });
  it("a wine listed twice shows once", () => {
    const a = { key: "x:1", source: "xwines", winery: "Quinta do Portal", name: "Grande Reserva", type: "Red" } as never;
    const b = { key: "x:2", source: "xwines", winery: "Quinta do Portal", name: "Grande Reserva", type: "Red" } as never;
    const c = { key: "x:3", source: "xwines", winery: "Quinta do Portal", name: "Grande Reserva", type: "White" } as never;
    expect(onceEach([a, b, c]).map((e: { key: string }) => e.key)).toEqual(["x:1", "x:3"]);
  });
});
