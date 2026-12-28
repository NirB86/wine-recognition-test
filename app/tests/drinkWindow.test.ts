import { describe, expect, it } from "vitest";
import { dueBottles, dueOf, usualWindow, windowFor } from "../src/lib/drinkWindow";

describe("drink window", () => {
  it("fresh whites and rosés early, big reds later", () => {
    expect(usualWindow({ type: "White", grapes: ["Sauvignon Blanc"] }, 2023)).toMatchObject({ from: 2023, to: 2026 });
    expect(usualWindow({ type: "Rosé", grapes: ["Grenache"] }, 2024)).toMatchObject({ from: 2024, to: 2026 });
    expect(usualWindow({ type: "Red", grapes: ["Cabernet Sauvignon"] }, 2020)).toMatchObject({ from: 2023, to: 2032 });
    expect(usualWindow({ type: "Red", grapes: ["Nebbiolo"], region: "Barolo" }, 2016)).toMatchObject({ from: 2022, to: 2036 });
  });
  it("reserves keep longer; vintage port for decades; NV gets none", () => {
    expect(usualWindow({ type: "Red", grapes: ["Cabernet Sauvignon"], name: "Reserve Cabernet Sauvignon" }, 2020)!.to).toBe(2036);
    expect(usualWindow({ type: "Dessert/Port", name: "Vintage Port" }, 2011)).toMatchObject({ from: 2021, to: 2051 });
    expect(usualWindow({ type: "Red", grapes: ["Merlot"] }, 0)).toBeNull();
  });
  it("your own years come first", () => {
    expect(windowFor({ type: "Red", grapes: ["Merlot"] }, { year: 2018, drinkTo: 2030 })).toEqual({ from: 2019, to: 2030, estimated: false });
  });
  it("tells past, soon, ready and wait", () => {
    expect(dueOf({ from: 2020, to: 2025, estimated: true }, 2026)).toBe("past");
    expect(dueOf({ from: 2020, to: 2027, estimated: true }, 2026)).toBe("soon");
    expect(dueOf({ from: 2020, to: 2030, estimated: true }, 2026)).toBe("ready");
    expect(dueOf({ from: 2028, to: 2035, estimated: true }, 2026)).toBe("wait");
  });
});

describe("bottles to open", () => {
  const wines = new Map([["sb", { type: "White", grapes: ["Sauvignon Blanc"] }], ["cab", { type: "Red", grapes: ["Cabernet Sauvignon"] }]]);
  it("past first, then the last year; snoozed and not-due left out", () => {
    const vs = [
      { wineKey: "cab", year: 2010, bottles: 1 }, // usual to 2022: past
      { wineKey: "sb", year: 2024, bottles: 2 }, // to 2027: soon in 2026
      { wineKey: "cab", year: 2022, bottles: 3 }, // to 2034: ready
      { wineKey: "sb", year: 2015, bottles: 0 }, // none left
    ];
    const d = dueBottles(wines, vs, {}, "2026-12-28");
    expect(d.map((x) => `${x.key}${x.year}:${x.due}`)).toEqual(["cab2010:past", "sb2024:soon"]);
    expect(dueBottles(wines, vs, { "cab|2010": "2027-01-28" }, "2026-12-28").map((x) => x.key)).toEqual(["sb"]);
  });
});
