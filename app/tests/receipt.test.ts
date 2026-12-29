import { describe, expect, it } from "vitest";
import { itemOf, wineLike } from "../src/lib/receipt";

describe("receipt lines", () => {
  it("reads a Hebrew supermarket line: barcode, size and price out", () => {
    const i = itemOf("7290008757041 יין סבן הילס שרדונה 750 מל 49.90");
    expect(i).toEqual({ text: "יין סבן הילס שרדונה", qty: 1, price: 49.9, year: null, barcode: "7290008757041" });
  });
  it("reads quantity times unit price", () => {
    expect(itemOf("YARDEN CAB SAUV 2020 2 x 120.00 240.00")).toEqual({ text: "YARDEN CAB SAUV", qty: 2, price: 120, year: 2020 });
    expect(itemOf("ירדן מרלו 3 יח' 270.00")).toMatchObject({ text: "ירדן מרלו", qty: 3, price: 90 });
  });
  it("skips totals, payment and the shop's details", () => {
    for (const t of ['סה"כ לתשלום 389.70', "מע\"מ 17% 56.62", "VISA **** 1234 389.70", "TOTAL 240.00", "טל: 03-1234567", "קופה 3 קופאי 12"]) expect(itemOf(t)).toBeNull();
  });
  it("tells wine lines from groceries", () => {
    expect(wineLike("יין סבן הילס שרדונה")).toBe(true);
    expect(wineLike("YARDEN CAB SAUV")).toBe(true);
    expect(wineLike("חלב תנובה 3%")).toBe(false);
    expect(wineLike("לחם אחיד פרוס")).toBe(false);
  });
});

describe("receipt lines read badly", () => {
  it("doesn't take a misread letter for a count", () => {
    expect(itemOf("mx 77 8023354378115")).toMatchObject({ qty: 1, barcode: "8023354378115" });
  });
  it("works the count out from the total when it was lost", () => {
    expect(itemOf("X 39.90 2 71n27 7290004494148 79.80")).toMatchObject({ qty: 2, price: 39.9, barcode: "7290004494148" });
  });
});

describe("counts from the figures", () => {
  it("a bottle price and a line total", () => {
    expect(itemOf("2 39.90 א יץ גליל מרלו דלתון79.80")).toMatchObject({ qty: 2, price: 39.9 });
  });
  it("a single price stays one bottle", () => {
    expect(itemOf("לחם אחיד פרוס 7.40")).toMatchObject({ qty: 1, price: 7.4 });
  });
});

describe("stray letters", () => {
  it("are dropped, not taken as noise", () => {
    expect(itemOf("8 ל גליל מרלו דלתון 2 | 39.90 א")).toMatchObject({ text: "גליל מרלו דלתון", price: 39.9 });
  });
});
