import { describe, expect, it } from "vitest";
import { sameCode, validBarcode } from "../src/lib/barcode";

describe("barcodes", () => {
  it("accepts real EAN-13 / EAN-8 / UPC-A codes and rejects misreads", () => {
    expect(validBarcode("8002235012345")).toBe(false); // wrong check digit
    expect(validBarcode("4006381333931")).toBe(true); // EAN-13
    expect(validBarcode("96385074")).toBe(true); // EAN-8
    expect(validBarcode("036000291452")).toBe(true); // UPC-A
    expect(validBarcode("12345")).toBe(false);
    expect(validBarcode("abc")).toBe(false);
  });
  it("treats UPC-A and its EAN-13 form as the same code", () => {
    expect(sameCode("036000291452", "0036000291452")).toBe(true);
    expect(sameCode("4006381333931", "4006381333932")).toBe(false);
  });
});
