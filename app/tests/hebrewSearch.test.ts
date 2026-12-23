import { describe, expect, it } from "vitest";
import { hebrewFor, readHebrew, setCountries } from "../src/lib/hebrewNames";
import { ISO } from "../src/lib/i18n";

setCountries(ISO);

describe("Hebrew search words", () => {
  it.each([
    ["מרלו", { text: "Merlot" }],
    ["קברנה סו", { text: "Cabernet Sauvignon" }],
    ["קברנה סוביניון גליל", { text: "Cabernet Sauvignon", region: "Galilee" }],
    ["ברקן מרלו", { text: "Barkan Merlot" }],
    ["ריוחה", { text: "", region: "Rioja" }],
    ["יין אדום מהגליל", { text: "", type: "Red", region: "Galilee" }],
    ["שרדונה צרפת", { text: "Chardonnay", country: "France" }],
    ["יקב רקנאטי", { text: "Recanati" }],
  ])("%s", (q, want) => expect(readHebrew(q)).toEqual(want));

  it("names grapes in Hebrew for the pickers", () => {
    expect(hebrewFor("Syrah/Shiraz")).toContain("שיראז");
    expect(hebrewFor("Merlot")).toEqual(["מרלו"]);
  });
});
