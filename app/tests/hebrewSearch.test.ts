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
    ["כרמל סלקטד קברנה סוביניון", { text: "Carmel Selected Cabernet Sauvignon" }],
    ["טפרברג אימפרשן מלבק", { text: "Teperberg Impression Malbec" }],
    ["סגל רחשים", { text: "Segal Rehasim" }],
    ["יין אדום כרמל", { text: "Carmel", type: "Red" }], // red stays red, not a wine called Edom
  ])("%s", (q, want) => expect(readHebrew(q)).toEqual(want));

  it("names grapes in Hebrew for the pickers", () => {
    expect(hebrewFor("Syrah/Shiraz")).toContain("שיראז");
    expect(hebrewFor("Merlot")).toEqual(["מרלו"]);
  });
});
