import { describe, expect, it } from "vitest";
import { checkWine } from "../src/lib/notWine";

describe("is it a wine label?", () => {
  it.each([
    ["NATURAL MINERAL WATER Low sodium", "mineral"],
    ["NEVIOT מים מינרליים טבעיים", "מים"],
    ["Heineken Lager Beer", "lager"],
    ["Coca Cola Zero", "cola"],
  ])("not wine: %s", (text, word) => expect(checkWine(text, 30)).toEqual({ wine: false, instead: word }));

  it("noise with only weak matches is not taken for wine", () => expect(checkWine("aa ee Tl rr", 12).wine).toBe(false));

  it.each(["Yarden Cabernet Sauvignon 2019", "CASA VALDUGA ORIGEM MERLOT", "13,5% vol", "Barkan יין אדום", "Spring Valley Chardonnay"])(
    "wine: %s", (text) => expect(checkWine(text, 10).wine).toBe(true));

  it("Claude's own answer wins", () => {
    expect(checkWine("Domaine X", 90, false).wine).toBe(false);
    expect(checkWine("mineral water", 10, true).wine).toBe(true);
  });

  it("the picture decides when the words say nothing", () => {
    expect(checkWine("MARE ALTA", 93, undefined, 0.3).wine).toBe(true);
    expect(checkWine("Dove Original Beauty Cream Bar", 43, undefined, 0.001)).toEqual({ wine: false, doubt: true });
    expect(checkWine("Head Shoulders Classic Clean", 38, undefined, null).wine).toBe(true); // no picture check: old rule
  });

  it("words that say water win over a bottle-shaped picture", () =>
    expect(checkWine("Natural Mineral Water", 30, undefined, 0.4)).toEqual({ wine: false, instead: "mineral" }));
});

describe("unreadable label", () => {
  it("asks for another photo when a wine bottle's label gave no real words and only weak matches", () => {
    // a real scan: "ge Sy Wy", the picture looked like wine, best guess 38
    expect(checkWine("ge Sy Wy", 38, undefined, 0.107, [["3", 98]])).toEqual({ wine: false, unreadable: true });
  });
  it("keeps the guesses when a real word was read or a match is decent", () => {
    expect(checkWine("irla Chardonnay", 78, undefined, 0.8, [["irla", 78], ["Chardonnay", 95]]).wine).toBe(true);
    expect(checkWine("ge Sy Wy", 55, undefined, 0.5, [["3", 98]]).wine).toBe(true);
  });
});
