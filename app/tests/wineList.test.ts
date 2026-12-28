import { describe, expect, it } from "vitest";
import { cleanRow, isHeading, noisy, queriesOf, rowsOf, type ReadLine } from "../src/lib/wineList";

const box = (x: number, y: number, w = 200, h = 20): [number, number][] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const grapes = new Set(["cabernet sauvignon", "merlot", "chardonnay", "cabernet", "sauvignon", "cabernet franc", "franc"]);

describe("wine list rows", () => {
  it("cleans prices, dots and years", () => {
    expect(cleanRow("Yarden Merlot 2019 ........ ₪240")).toEqual({ text: "Yarden Merlot", year: 2019, price: "₪240" });
    expect(cleanRow("Tzora Shoresh Blanc 2022  45/180")).toMatchObject({ text: "Tzora Shoresh Blanc", year: 2022, price: "45/180" });
    expect(cleanRow("Recanati Reserve Syrah 180 NIS").text).toBe("Recanati Reserve Syrah");
    expect(cleanRow("CloudyBaySauvignonBlanc2023")).toMatchObject({ text: "Cloudy Bay Sauvignon Blanc", year: 2023 });
  });
  it("skips headings and a grape alone", () => {
    expect(isHeading("RED WINES", grapes)).toBe(true);
    expect(isHeading("Wines by the glass", grapes)).toBe(true);
    expect(isHeading("Cabernet Sauvignon", grapes)).toBe(false); // kept, as the second line of a wine
    expect(isHeading("Yarden Cabernet Sauvignon", grapes)).toBe(false);
  });
  it("skips misread print", () => {
    expect(noisy("סחה! ! הסחקולט עה ץ טסו:)")).toBe(true);
    expect(noisy("הש וספת ט ו ד")).toBe(true);
    expect(noisy("ירדן קברנה סוביניון 2020 ₪280")).toBe(false);
    expect(noisy("Marqués de Riscal Rioja Reserva 2018 ₪230")).toBe(false);
  });
  it("joins words at one height into a row, and tries two-line wines together", () => {
    const lines: ReadLine[] = [
      { text: "RED WINES", box: box(10, 10) },
      { text: "Pelter Matar", box: box(10, 50) }, { text: "Cabernet Franc", box: box(10, 74) }, { text: "₪220", box: box(300, 75, 50) },
      { text: "Yarden Merlot 2019", box: box(10, 120) }, { text: "₪240", box: box(300, 121, 50) },
    ];
    const rows = rowsOf(lines, grapes);
    expect(rows.map((r) => r.text)).toEqual(["Pelter Matar", "Cabernet Franc", "Yarden Merlot"]);
    expect(rows[2]).toMatchObject({ year: 2019, price: "₪240" });
    expect(rows[1].alone).toBe(false);
    const q = queriesOf(rows).map((x) => x.text);
    expect(q).toContain("Pelter Matar Cabernet Franc");
    expect(q).not.toContain("Cabernet Franc"); // a grape alone is never looked up
  });
});
