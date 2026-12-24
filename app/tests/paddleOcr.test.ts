import { describe, expect, it } from "vitest";
import { boxesFrom, cropLine, decode, detInput, minAreaRect, wordsOfLines } from "../src/lib/paddleOcr";

describe("label reader steps", () => {
  it("sizes the picture for the line finder: short side 736, multiples of 32", () => {
    const p = { data: new Uint8ClampedArray(400 * 300 * 4), width: 400, height: 300 };
    const d = detInput(p);
    expect([d.w % 32, d.h % 32]).toEqual([0, 0]);
    expect(d.h).toBe(736);
    expect(d.input.length).toBe(3 * d.w * d.h);
  });

  it("finds the smallest box around a tilted line", () => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 100; i++) for (let j = 0; j <= 10; j++) pts.push([i * Math.cos(0.3) - j * Math.sin(0.3), i * Math.sin(0.3) + j * Math.cos(0.3)]);
    const r = minAreaRect(pts);
    expect(Math.max(r.hw, r.hh) * 2).toBeCloseTo(100, 0);
    expect(Math.min(r.hw, r.hh) * 2).toBeCloseTo(10, 0);
  });

  it("turns the line map into boxes, top to bottom, scaled to the picture", () => {
    const w = 64, h = 64, pred = new Float32Array(w * h);
    for (let y = 40; y < 48; y++) for (let x = 8; x < 40; x++) pred[y * w + x] = 0.9; // lower line
    for (let y = 10; y < 18; y++) for (let x = 8; x < 56; x++) pred[y * w + x] = 0.9; // upper line
    for (let y = 30; y < 32; y++) for (let x = 50; x < 52; x++) pred[y * w + x] = 0.9; // a speck: too small
    const boxes = boxesFrom(pred, w, h, 128, 128);
    expect(boxes.length).toBe(2);
    expect(boxes[0][0][1]).toBeLessThan(boxes[1][0][1]);
    const [tl, tr, br] = boxes[0];
    expect(tr[0] - tl[0]).toBeGreaterThan(96); // 48 wide, doubled, plus the margin
    expect(br[1] - tr[1]).toBeGreaterThan(16);
  });

  it("cuts a line out straight, and turns tall lettering to read across", () => {
    const p = { data: new Uint8ClampedArray(20 * 40 * 4).fill(200), width: 20, height: 40 };
    const c = cropLine(p, [[0, 0], [10, 0], [10, 30], [0, 30]]);
    expect([c.width, c.height]).toEqual([30, 10]);
  });

  it("reads the model's output: repeats and blanks dropped, the last class a space", () => {
    const chars = ["a", "b"]; // classes: 0 blank, 1 a, 2 b, 3 space
    const steps = [1, 1, 0, 1, 3, 2]; // a a _ a ␠ b -> "aa b"
    const out = new Float32Array(steps.length * 4);
    steps.forEach((k, t) => (out[t * 4 + k] = 0.9));
    const [r] = decode(out, [1, steps.length, 4], chars);
    expect(r.text).toBe("aa b");
    expect(r.score).toBeCloseTo(0.9);
    expect(wordsOfLines([{ ...r, box: [] }])).toEqual([["aa", 90], ["b", 90]]);
  });
});
