import { describe, expect, it } from "vitest";
import { Matcher, type Entry } from "../src/lib/matcher";

const wine = (i: number, winery: string, name: string, region = ""): Entry =>
  ({ key: `x:${i}`, winery, name, region, country: "", type: "Red", grapes: [], vintages: [], ratings: 0 } as unknown as Entry);
// Each word in at least two wines, as the cut asks.
const m = new Matcher([
  wine(1, "Abadia de Aragon", "Tinto"), wine(2, "Abadia de Aragon", "Rosado"),
  wine(3, "Chateau Laville", "Rouge"), wine(4, "Chateau Margot", "Rouge"),
  wine(5, "Ippolito", "Rosso Classico Superiore"), wine(6, "Librandi", "Rosso Classico Superiore"),
  wine(7, "Bodega Ragon", "Dea"),
]);

describe("words run together", () => {
  it("cuts them into listed words, joining words included", () => {
    expect(m.split("abadiadearagon")).toEqual(["abadia", "de", "aragon"]);
    expect(m.split("rossoclassicosuperiore")).toEqual(["rosso", "classico", "superiore"]);
  });
  it("allows one misread piece close to a listed word", () => expect(m.split("chateaulavile")).toEqual(["chateau", "lavile"]));
  it("leaves noise alone", () => expect(m.split("xqzvtrplkm")).toBeNull());
  it("keeps the reader's capitals and confidence", () =>
    expect(m.unglue([["ROSSOCLASSICOSUPERIORE", 91], ["Ippolito", 88]])).toEqual([["ROSSO", 91], ["CLASSICO", 91], ["SUPERIORE", 91], ["Ippolito", 88]]));
});
