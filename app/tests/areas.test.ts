import { describe, expect, it } from "vitest";
import { AREAS, areaOf, homesOf } from "../src/lib/areas";
import { KINDS } from "../src/lib/sommelier";
import { ISO, allCountries } from "../src/lib/i18n";
import { areaFrom } from "../src/lib/locate";

describe("wine areas", () => {
  it("every home names an area of its own country, and every area id is used once", () => {
    const ids = Object.values(AREAS).flat().map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [country, areas] of Object.entries(AREAS))
      for (const k of KINDS) for (const h of homesOf(country, k.id)) expect(areas.map((a) => a.id), `${k.id} in ${country}`).toContain(h);
  });
  it("a wine's region finds its area in the new countries", () => {
    expect(areaOf("Argentina", "Uco Valley")).toBe("ar-uco");
    expect(areaOf("Argentina", "Lujan de Cuyo")).toBe("ar-men");
    expect(areaOf("Argentina", "Cafayate Valley")).toBe("ar-north");
    expect(areaOf("Chile", "Colchagua Valley")).toBe("cl-rap");
    expect(areaOf("Australia", "Barossa Valley")).toBe("au-sa");
    expect(areaOf("Australia", "Margaret River")).toBe("au-wa");
    expect(areaOf("Germany", "Mosel")).toBe("de-mosel");
    expect(areaOf("Germany", "Rheingau")).toBe("de-rhine");
    expect(areaOf("Portugal", "Douro")).toBe("pt-douro");
    expect(areaOf("Portugal", "Alentejano")).toBe("pt-alen");
    expect(areaOf("South Africa", "Stellenbosch")).toBe("za-stel");
    expect(areaOf("Canada", "Okanagan Valley")).toBe("ca-bc");
    expect(areaOf("New Zealand", "Marlborough")).toBe("nz-marl");
    expect(areaOf("New Zealand", "Central Otago")).toBe("nz-south");
  });
  it("Israel has no areas, by choice", () => {
    expect(AREAS.Israel).toBeUndefined();
  });
  it("the phone's position finds the area in the new countries", () => {
    expect(areaFrom("Argentina", { city: "Mendoza", state: "Mendoza" })).toBe("ar-men");
    expect(areaFrom("South Africa", { city: "Stellenbosch", state: "Western Cape" })).toBe("za-stel");
    expect(areaFrom("Australia", { city: "Melbourne", state: "Victoria" })).toBe("au-vic");
    expect(areaFrom("Germany", { city: "Trier", state: "Rhineland-Palatinate" })).toBe("de-mosel");
  });
  it("a town that isn't listed: the nearest area to where you are", () => {
    // both in Rhineland-Palatinate: the Mosel and the Pfalz told apart by distance
    expect(areaFrom("Germany", { town: "Bernkastel-Kues", state: "Rhineland-Palatinate" }, [49.92, 7.07])).toBe("de-mosel");
    expect(areaFrom("Germany", { town: "Landau in der Pfalz", state: "Rhineland-Palatinate" }, [49.2, 8.12])).toBe("de-pfalz");
    expect(areaFrom("France", { town: "Mâcon", state: "Bourgogne-Franche-Comté" }, [46.3, 4.83])).toBe("fr-bur");
    expect(areaFrom("Chile", { town: "Santa Cruz", state: "O'Higgins" }, [-34.64, -71.36])).toBe("cl-rap");
  });
});

describe("every country in the search", () => {
  it("has the countries that make little wine, named in the chosen language", () => {
    const all = allCountries();
    expect(all.length).toBeGreaterThan(200);
    for (const c of ["Nepal", "Laos", "Fiji", "Czech Republic", "Turkey", "United States", "DR Congo"]) expect(all).toContain(c);
    // each gets its country code, so countryName says it in Hebrew, Spanish or French
    expect(ISO.Nepal).toBe("NP");
    expect(ISO["DR Congo"]).toBe("CD");
    expect(new Intl.DisplayNames(["he"], { type: "region" }).of(ISO.Nepal)).toBe("נפאל");
  });
});
