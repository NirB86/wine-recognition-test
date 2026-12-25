import { describe, expect, it } from "vitest";
import { bottleColumns } from "../src/lib/ocr";

const box = (x: number, y: number, w: number, h = 20): [number, number][] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

describe("bottleColumns", () => {
  it("finds one column per bottle when the words stand apart", () => {
    const boxes = [box(50, 300, 120), box(60, 340, 100), box(400, 300, 110), box(410, 350, 90), box(800, 320, 120), box(810, 360, 80)];
    expect(bottleColumns(boxes, 1000)).toHaveLength(3);
  });
  it("finds none on one label", () => {
    expect(bottleColumns([box(300, 100, 300), box(320, 140, 250), box(350, 200, 200)], 1000)).toEqual([]);
  });
  it("ignores a lone word and a line across the photo", () => {
    expect(bottleColumns([box(50, 300, 120), box(60, 340, 100), box(700, 300, 40), box(0, 900, 900)], 1000)).toEqual([]);
  });
});
