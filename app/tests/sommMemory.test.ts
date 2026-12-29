import { beforeEach, describe, expect, it } from "vitest";
import { dueGot, gotIt, keepLast, lastAnswers, noList, sayNo, snoozeGot, undoNo } from "../src/lib/sommMemory";

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v),
  };
});

describe("the sommelier's memory", () => {
  it("asks how it was from the next day, not before, and not once rated", () => {
    gotIt("w1", new Date(2026, 11, 29, 20));
    expect(dueGot(new Set(), new Date(2026, 11, 29, 23))).toBeUndefined();
    expect(dueGot(new Set(), new Date(2026, 11, 30, 9))?.key).toBe("w1");
    expect(dueGot(new Set(["w1"]), new Date(2026, 11, 30, 9))).toBeUndefined();
    snoozeGot("w1", 2, new Date(2026, 11, 30, 9));
    expect(dueGot(new Set(), new Date(2026, 11, 31, 9))).toBeUndefined();
    expect(dueGot(new Set(), new Date(2027, 0, 1, 9))?.key).toBe("w1");
  });
  it("counts not for me and can undo it", () => {
    sayNo("tannat"); sayNo("tannat");
    expect(noList()).toEqual({ tannat: 2 });
    undoNo("tannat");
    expect(noList()).toEqual({});
  });
  it("remembers the last answers", () => {
    expect(lastAnswers()).toBeNull();
    keepLast({ occasion: "dinner", food: "lamb curry" });
    expect(lastAnswers()).toEqual({ occasion: "dinner", food: "lamb curry" });
  });
});
