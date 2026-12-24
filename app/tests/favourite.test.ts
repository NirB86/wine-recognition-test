import { describe, expect, it } from "vitest";
import { favourite } from "../src/lib/favourite";

const w = (grapes: string[], country: string, rating: number | null) => ({ grapes, country, rating });

describe("favourite", () => {
  it("is the grape with the best average over two or more wines", () => {
    expect(favourite([w(["Merlot"], "Brazil", 4), w(["Merlot"], "Chile", 4.5), w(["Syrah"], "France", 5), w(["Malbec"], "Argentina", 3), w(["Malbec"], "Argentina", 3)]))
      .toEqual({ kind: "grape", value: "Merlot" });
  });
  it("ties go to the grape with more wines", () => {
    expect(favourite([w(["Merlot"], "A", 4), w(["Merlot"], "B", 4), w(["Syrah"], "C", 4), w(["Syrah"], "D", 4), w(["Syrah"], "E", 4)]))
      .toEqual({ kind: "grape", value: "Syrah" });
  });
  it("falls back to a country when no grape repeats", () => {
    expect(favourite([w(["Merlot"], "Israel", 4), w(["Syrah"], "Israel", 5), w(["Malbec"], "Chile", 3)])).toEqual({ kind: "country", value: "Israel" });
  });
  it("one liked wine: its grape; one disliked or none rated: nothing", () => {
    expect(favourite([w(["Gaglioppo"], "Italy", 4.5)])).toEqual({ kind: "grape", value: "Gaglioppo" });
    expect(favourite([w(["Gaglioppo"], "Italy", 2)])).toBeNull();
    expect(favourite([w(["Merlot"], "Brazil", null)])).toBeNull();
    expect(favourite([])).toBeNull();
  });
});
