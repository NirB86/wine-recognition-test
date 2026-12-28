import { describe, expect, it } from "vitest";
import { progressOf, type Tasted } from "../src/lib/levels";

const t = (wineKey: string, type: string, grapes: string[], country: string, date: string, aromas = 0): Tasted =>
  ({ wineKey, type, grapes, country, date, aromas: Array(aromas).fill("Cherry") });

describe("taste levels", () => {
  it("starts at nothing, then first sips, then taster at 3 different wines", () => {
    expect(progressOf([]).level).toBeNull();
    expect(progressOf([t("a", "Red", ["Merlot"], "Israel", "2026-12-01")]).level?.n).toBe(1);
    // the same wine three times is still one wine
    const same = [1, 2, 3].map((d) => t("a", "Red", ["Merlot"], "Israel", `2026-12-0${d}`));
    expect(progressOf(same).level?.n).toBe(1);
    const three = ["a", "b", "c"].map((k) => t(k, "Red", ["Merlot"], "Israel", "2026-12-01"));
    expect(progressOf(three).level?.n).toBe(2);
  });
  it("ten wines in one evening, one grape: not an explorer, and the hint names a grape", () => {
    const ten = Array.from({ length: 10 }, (_, i) => t("w" + i, "Red", ["Merlot"], "Israel", "2026-12-01"));
    const p = progressOf(ten);
    expect(p.level?.n).toBe(2);
    expect(p.next?.n).toBe(3);
    expect(p.hint).toEqual({ kind: "grapes", what: "Cabernet Sauvignon" });
  });
  it("width and time make an explorer", () => {
    const g = ["Merlot", "Chardonnay", "Riesling", "Syrah/Shiraz", "Malbec"];
    const c = ["Israel", "France", "Argentina"];
    const ten = Array.from({ length: 10 }, (_, i) => t("w" + i, i % 2 ? "White" : "Red", [g[i % 5]], c[i % 3], i < 5 ? "2026-11-10" : "2026-12-10"));
    expect(progressOf(ten).level?.n).toBe(3);
  });
});
