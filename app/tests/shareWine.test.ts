import { describe, expect, it } from "vitest";
import { packWine, unpackWine, type SharedWine } from "../src/lib/shareWine";

const wine: SharedWine = {
  key: "x:122301", source: "xwines", name: "Origem Merlot", winery: "Casa Valduga", country: "Brazil",
  region: "Vale dos Vinhedos", type: "Red", grapes: ["Merlot"], abv: 13.5, year: 2019,
};

describe("shared wine links", () => {
  it("round-trips a wine with stars, a Hebrew note and a name", () => {
    const x = { ...wine, rating: 4.5, note: "מעולה עם סטייק — très bon", from: "ניר" };
    const s = packWine(x);
    expect(s).toMatch(/^[A-Za-z0-9_-]+$/); // safe in a URL as is
    expect(unpackWine(s)).toEqual(x);
  });

  it("leaves out what wasn't chosen", () => {
    const back = unpackWine(packWine({ ...wine, year: null, note: "  " }))!;
    expect(back.year).toBeNull();
    expect(back.rating).toBeUndefined();
    expect(back.note).toBeUndefined();
  });

  it("keeps private wines private-sourced and trims long notes", () => {
    const back = unpackWine(packWine({ ...wine, key: "p:abc", source: "private", rating: 3, note: "a".repeat(999) }))!;
    expect(back.source).toBe("private");
    expect(back.note!.length).toBe(280);
  });

  it("rejects broken links", () => {
    expect(unpackWine(null)).toBeNull();
    expect(unpackWine("not-a-link")).toBeNull();
    expect(unpackWine(packWine(wine).slice(0, 20))).toBeNull();
    expect(unpackWine(btoa(JSON.stringify({ k: 1 })))).toBeNull();
  });

  it("ignores out-of-range stars", () => {
    expect(unpackWine(btoa(JSON.stringify({ k: "x:1", n: "A", w: "B", st: 9 })))!.rating).toBeUndefined();
  });
});
