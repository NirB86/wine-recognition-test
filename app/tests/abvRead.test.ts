import { describe, expect, it } from "vitest";
import { abvOf } from "../src/lib/abvRead";

describe("alcohol from the label", () => {
  it("reads the usual ways it is printed", () => {
    expect(abvOf("750 ml e ITALIA 12% vol.")).toBe(12);
    expect(abvOf("Alc. 13,5% by vol")).toBe(13.5);
    expect(abvOf("14.5 % alc")).toBe(14.5);
    expect(abvOf("ALC 14% VOL")).toBe(14);
    expect(abvOf("alc. 11%")).toBe(11);
  });
  it("leaves grape shares and odd numbers alone", () => {
    expect(abvOf("100% Cabernet Sauvignon 2014")).toBeNull();
    expect(abvOf("85% Merlot 15% Cabernet Franc")).toBeNull();
    expect(abvOf("MASCOTA VINEYARDS MENDOZA")).toBeNull();
    expect(abvOf("75% vol")).toBeNull();
  });
});
