import { describe, expect, it } from "vitest";
import { appellationOf, withAppellation } from "../src/lib/appellations";

describe("one-grape appellations", () => {
  it("Chablis is Chardonnay, and from Chablis", () => {
    expect(withAppellation({ name: "Chablis 1er Cru", country: "France", type: "White", region: "Côte de Beaune", grapes: [] }))
      .toMatchObject({ grapes: ["Chardonnay"], region: "Chablis" });
    expect(withAppellation({ name: "Petit Chablis", country: "France", type: "White", region: "Petit Chablis", grapes: ["Sauvignon Blanc"] }))
      .toMatchObject({ grapes: ["Chardonnay"], region: "Petit Chablis" });
  });
  it("Sancerre by colour", () => {
    expect(appellationOf({ name: "Sancerre Rouge", country: "France", type: "Red" })?.grape).toBe("Pinot Noir");
    expect(appellationOf({ name: "Sancerre", country: "France", type: "White" })?.grape).toBe("Sauvignon Blanc");
  });
  it("Muscadet is Melon de Bourgogne, not Muscat", () => {
    expect(appellationOf({ name: "Muscadet Sèvre et Maine", country: "France", type: "White" })?.grape).toBe("Melon de Bourgogne");
  });
  it("not for another country, a colour the rule doesn't know, or Pouilly-Fuissé", () => {
    expect(appellationOf({ name: "Chablis", country: "United States", type: "White" })).toBeNull();
    expect(appellationOf({ name: "Chablis", country: "France", type: "Sparkling" })).toBeNull();
    expect(appellationOf({ name: "Pouilly-Fuissé", country: "France", type: "White" })).toBeNull();
  });
});
