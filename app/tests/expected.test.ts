import { describe, expect, it } from "vitest";
import { climateOf, expectedOf } from "../src/lib/expected";

describe("expected style", () => {
  it("knows warm and cool places", () => {
    expect(climateOf("Chile", "Maipo Valley")).toBe("warm");
    expect(climateOf("Chile", "Casablanca Valley")).toBe("cool");
    expect(climateOf("France", "Burgundy")).toBe("cool");
    expect(climateOf("France", "Bordeaux")).toBe("moderate");
    expect(climateOf("United States", "Napa Valley")).toBe("warm");
    expect(climateOf("New Zealand", "")).toBe("cool");
  });
  it("Chilean Cabernet: rich, ripe, with mint", () => {
    const e = expectedOf({ type: "Red", grapes: ["Cabernet Sauvignon"], country: "Chile", region: "Maipo Valley" })!;
    expect(e.feel).toBe("rich");
    expect(e.through).toBe("ripe");
    expect(e.aromas).toContain("mint");
  });
  it("Chardonnay: Burgundy creamy with oak, Chablis crisp, California rich", () => {
    expect(expectedOf({ type: "White", grapes: ["Chardonnay"], country: "France", region: "Burgundy" })).toMatchObject({ feel: "smooth", through: "oak" });
    expect(expectedOf({ type: "White", grapes: ["Chardonnay"], country: "France", region: "Chablis" })).toMatchObject({ feel: "light", through: "fresh" });
    expect(expectedOf({ type: "White", grapes: ["Chardonnay"], country: "United States", region: "Napa Valley" })).toMatchObject({ feel: "rich", through: "oak" });
  });
  it("Pinot Noir from Burgundy is light; Rioja is oaky; Marlborough Sauvignon is crisp", () => {
    expect(expectedOf({ type: "Red", grapes: ["Pinot Noir"], country: "France", region: "Burgundy", body: "Light-bodied" })!.feel).toBe("light");
    expect(expectedOf({ type: "Red", grapes: ["Tempranillo"], country: "Spain", region: "Rioja" })!.through).toBe("oak");
    expect(expectedOf({ type: "White", grapes: ["Sauvignon Blanc"], country: "New Zealand", region: "Marlborough" })).toMatchObject({ feel: "light", through: "fresh" });
  });
  it("port is rich", () => {
    expect(expectedOf({ type: "Dessert/Port", grapes: ["Touriga Nacional"], country: "Portugal", region: "Porto", name: "Tawny Port" })!.feel).toBe("rich");
  });
});

import { notesOf } from "../src/lib/grapeNotes";
describe("no guessing", () => {
  it("a red or white with no grape: no taste to expect (it made a light semi-dry white 'rich and jammy')", () => {
    expect(expectedOf({ type: "White", grapes: [], country: "Israel", name: "Semi Dry White" })).toBeNull();
    expect(expectedOf({ type: "Red", grapes: [], country: "Israel" })).toBeNull();
    expect(expectedOf({ type: "Rosé", grapes: [], country: "Israel" })).not.toBeNull();
  });
  it("reads semi-dry in Hebrew as well as English", () => {
    expect(notesOf("white", [], 0, 2, "", "לבן חצי יבש אשבל").taste).toMatch(/off-dry/i);
    expect(notesOf("white", [], 0, 2, "", "Semi Dry White").taste).toMatch(/off-dry/i);
    expect(notesOf("white", [], 0, 2, "", "לבן יבש").taste).not.toMatch(/off-dry/i);
  });
});
