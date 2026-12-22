// Every text the app translates has a Hebrew, Spanish and French version, with the same {placeholders}.
import { describe, expect, it } from "vitest";
import he from "../src/i18n/he";
import es from "../src/i18n/es";
import fr from "../src/i18n/fr";
import { appKeys } from "./i18nKeys";

const keys = [...appKeys()];
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(" ");

describe.each([["he", he], ["es", es], ["fr", fr]] as const)("%s", (_, d) => {
  it("has every key", () => {
    expect(keys.filter((k) => !(k in d))).toEqual([]);
  });
  it("keeps the placeholders", () => {
    expect(keys.filter((k) => k in d && holes(d[k]) !== holes(k))).toEqual([]);
  });
});

describe("keys", () => {
  it("finds the app's texts", () => {
    expect(keys.length).toBeGreaterThan(500);
    expect(keys).toContain("How much did you enjoy it?");
  });
});
