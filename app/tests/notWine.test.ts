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
