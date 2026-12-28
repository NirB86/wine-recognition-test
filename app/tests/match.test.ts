import { describe, expect, it } from "vitest";
import { fitOf, type Rated } from "../src/lib/match";

const r = (type: string, grapes: string[], country: string, rating: number, region = ""): Rated => ({ type, grapes, country, region, rating });
// Loves big reds, not keen on Sauvignon Blanc
const mine: Rated[] = [
  r("Red", ["Cabernet Sauvignon"], "Chile", 4.5, "Maipo Valley"),
  r("Red", ["Cabernet Sauvignon", "Merlot"], "Israel", 4.5, "Galilee"),
  r("Red", ["Syrah/Shiraz"], "Australia", 4),
  r("White", ["Sauvignon Blanc"], "New Zealand", 2.5),
  r("White", ["Sauvignon Blanc"], "France", 2),
];

describe("match score", () => {
  it("needs a few rated wines", () => {
    expect(fitOf({ type: "Red", grapes: ["Merlot"] }, mine.slice(0, 2))).toBeNull();
  });
  it("a Cabernet fits much better than a Sauvignon Blanc", () => {
    const cab = fitOf({ type: "Red", grapes: ["Cabernet Sauvignon"], country: "Chile" }, mine)!;
    const sb = fitOf({ type: "White", grapes: ["Sauvignon Blanc"], country: "Chile" }, mine)!;
    expect(cab.pct).toBeGreaterThan(70);
    expect(sb.pct).toBeLessThan(45);
    expect(cab.because[0]).toMatchObject({ kind: "grape", what: "Cabernet Sauvignon", n: 2 });
    expect(sb.because[0]).toMatchObject({ kind: "grape", what: "Sauvignon Blanc", n: 2 });
  });
  it("no guess for a style never rated", () => {
    expect(fitOf({ type: "Sparkling", grapes: ["Glera/Prosecco"], country: "Italy" }, mine)).toBeNull();
  });
});
