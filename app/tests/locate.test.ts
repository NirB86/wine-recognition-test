import { describe, expect, it } from "vitest";
import { areaFrom, countryFrom } from "../src/lib/locate";

describe("where you are, from the phone's position", () => {
  const known = ["Spain", "Israel", "United States", "France"];
  it("country by name or code", () => {
    expect(countryFrom({ country: "Spain", country_code: "es" }, known)).toBe("Spain");
    expect(countryFrom({ country: "United States of America", country_code: "us" }, known)).toBe("United States");
  });
  it("area by city, then by its name", () => {
    expect(areaFrom("Spain", { city: "Barcelona", state: "Catalonia" })).toBe("es-cat");
    expect(areaFrom("Spain", { city: "Zaragoza", state: "Aragon" })).toBe("es-ara");
  });
  it("no area for a country without areas", () => {
    expect(areaFrom("Atlantis", { city: "Nowhere" })).toBeNull();
  });
});
