import { describe, expect, it } from "vitest";
import { serving } from "../src/lib/serving";

describe("port is served by style, not at room temperature", () => {
  const port = (name: string) => serving({ type: "Dessert/Port", grapes: ["Touriga Nacional"], name }).temp.c;
  it("tawny chilled", () => expect(port("10 Year Old Tawny Port")).toBe("10–14 °C"));
  it("white port cold", () => expect(port("Fine White Port")).toBe("6–8 °C"));
  it("vintage and ruby cool", () => expect(port("Vintage Port")).toBe("14–16 °C"));
  it("a port of unknown style chilled", () => expect(port("Portura")).toBe("10–14 °C"));
});

describe("what to expect", () => {
  it("a Cabernet: its aromas, dry, firm tannins, grips", () => {
    const n = serving({ type: "Red", grapes: ["Cabernet Sauvignon"], body: "Full-bodied" }).notes;
    expect(n.aromas).toContain("blackcurrant");
    expect(n.taste).toMatch(/^Dry, full-bodied, firm tannins/);
    expect(n.feel).toMatch(/Grips/);
  });
  it("a semi-dry white reads as off-dry", () => {
    expect(serving({ type: "White", grapes: [], name: "Semi Dry White" }).notes.taste).toMatch(/^Off-dry/);
  });
  it("a tawny smells of caramel and walnut", () => {
    expect(serving({ type: "Dessert/Port", grapes: [], name: "Tawny Port" }).notes.aromas).toEqual(expect.arrayContaining(["caramel", "walnut"]));
  });
});
