import { describe, expect, it } from "vitest";
import { placeOf } from "../src/lib/place";

const d = (region = "", country = "") => ({ name: "", producer: "", region, country, type: "", grapes: [] });
const list = [
  { winery: "Antinori", region: "Toscana", country: "Italy" },
  { winery: "Antinori", region: "Toscana", country: "Italy" },
  { winery: "Antinori", region: "Chianti Classico", country: "Italy" },
  { winery: "Marchesi Antinori", region: "Toscana", country: "Italy" },
  { winery: "Big Group", region: "Mendoza", country: "Argentina" },
  { winery: "Big Group", region: "Maipo", country: "Chile" },
];

describe("where a wine with no region is from", () => {
  it("a region in its name comes first", () => {
    expect(placeOf("Antinori", d("Bolgheri", "Italy"), list)).toEqual({ region: "Bolgheri", country: "Italy", how: "name" });
  });
  it("else the winery's wines, when most agree", () => {
    expect(placeOf("Antinori", null, list)).toEqual({ region: "Toscana", country: "Italy", how: "winery" });
  });
  it("a winery name inside a longer one counts when there is no exact one", () => {
    expect(placeOf("Marchesi", null, list)?.region).toBe("Toscana");
  });
  it("wines that disagree: nothing, rather than a wrong place", () => {
    expect(placeOf("Big Group", null, list)).toBeNull();
  });
  it("a country in the name narrows the winery's wines", () => {
    expect(placeOf("Big Group", d("", "Chile"), list)).toEqual({ region: "Maipo", country: "Chile", how: "name" });
  });
  it("an unknown winery: nothing", () => {
    expect(placeOf("Nobody", null, list)).toBeNull();
  });
});
