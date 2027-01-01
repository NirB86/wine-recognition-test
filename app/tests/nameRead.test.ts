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
