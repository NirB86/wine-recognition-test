import { describe, expect, it } from "vitest";
import { FAMILIES, familyAt, listName, tryNext, winesFor, type WheelWine } from "../src/lib/wheel";
import { readFileSync } from "node:fs";
import { aromasFor } from "../src/lib/tasting";

const STYLES = ["red", "white", "rose", "orange", "sparkling", "sweet", "fortified"] as const;
const GRAPES = ["sauvignon blanc", "chardonnay", "riesling", "chenin blanc", "pinot grigio", "pinot gris", "gewurztraminer", "viognier", "albarino", "gruner veltliner", "muscat", "semillon", "pinot noir", "cabernet sauvignon", "merlot", "cabernet franc", "carmenere", "syrah", "shiraz", "grenache", "tempranillo", "sangiovese", "nebbiolo", "malbec", "zinfandel", "gamay", "touriga nacional", "pinotage"];

describe("the taste wheel", () => {
  it("uses only aromas the tasting form knows (so they are translated)", () => {
    const known = new Set([...STYLES.flatMap((s) => aromasFor(s, GRAPES).all)]);
    const unknown = FAMILIES.flatMap((f) => f.aromas.filter((a) => !known.has(a)));
    expect(unknown).toEqual([]);
  });
  it("finds the family under the pointer", () => {
    expect(familyAt(0)).toBe(0);
    expect(familyAt(-45)).toBe(1);
    expect(familyAt(45)).toBe(7);
    expect(familyAt(-360 - 90)).toBe(2);
  });
  const wines: WheelWine[] = [
    { key: "a", name: "Origem Merlot", type: "Red", grapes: ["Merlot"], noted: [] },
    { key: "b", name: "Sancerre", type: "White", grapes: ["Sauvignon Blanc"], noted: ["Lime"] },
    { key: "c", name: "Mystery red", type: "Red", grapes: [], noted: ["Plum", "Blackberry"] },
  ];
  it("puts what you noted before what the grape usually has", () => {
    const dark = FAMILIES.find((f) => f.id === "dark")!;
    const m = winesFor(dark, wines);
    expect(m.map((x) => x.key)).toEqual(["c", "a"]);
    expect(m[0].noted).toEqual(["Plum", "Blackberry"]);
    expect(m[1].usual).toContain("Plum");
    const citrus = FAMILIES.find((f) => f.id === "citrus")!;
    expect(winesFor(citrus, wines)[0]).toMatchObject({ key: "b", noted: ["Lime"] });
  });
  it("suggests a grape you haven't had", () => {
    const dark = FAMILIES.find((f) => f.id === "dark")!;
    expect(tryNext(dark, wines)[0]).toBe("Cabernet Sauvignon");
    const citrus = FAMILIES.find((f) => f.id === "citrus")!;
    expect(tryNext(citrus, wines)[0]).toBe("Riesling");
  });
  it("links every suggested grape to a name the wine list has", () => {
    const d = JSON.parse(readFileSync(new URL("../public/data/wines.json", import.meta.url), "utf8"));
    const fold = (g: string) => g.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
    const have = new Set((d.tables.grape as string[]).map(fold));
    expect(FAMILIES.flatMap((f) => f.grapes.map(([g]) => listName(g))).filter((g) => !have.has(fold(g)))).toEqual([]);
  });
  it("reads paired grape names from the wine list", () => {
    const spice = FAMILIES.find((f) => f.id === "spice")!;
    const m = winesFor(spice, [{ key: "s", name: "Shiraz", type: "Red", grapes: ["Syrah/Shiraz"], noted: [] }]);
    expect(m[0]?.usual).toContain("Black pepper");
  });
});
