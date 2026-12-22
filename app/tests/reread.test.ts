import { describe, expect, it } from "vitest";
import { combine, needsReread } from "../src/lib/reread";

const s = (key: string, score: number) => ({ key, score });

describe("second, enlarged read", () => {
  it("runs only after a weak first match", () => {
    expect(needsReread([])).toBe(true);
    expect(needsReread([s("a", 29)])).toBe(true);
    expect(needsReread([s("a", 30)])).toBe(false);
  });
  it("uses the second reading when it matches clearly better", () => {
    expect(combine([s("a", 15)], [s("b", 19), s("c", 10)])).toEqual({ use: "second", list: [s("b", 19), s("c", 10)] });
  });
  it("otherwise keeps the first best on top and merges the rest", () => {
    // Palazzo della Torre: both readings scored 19; the right wine (p) was only in the enlarged one.
    const c = combine([s("t", 19), s("g", 18), s("x", 10)], [s("p", 19), s("g", 17), s("y", 12)]);
    expect(c.use).toBe("first");
    expect(c.list.map((x) => x.key)).toEqual(["t", "p", "g", "y", "x"]);
  });
  it("falls back to the second list when the first found nothing", () => {
    expect(combine([], [s("b", 2)]).list).toEqual([s("b", 2)]);
  });
});
