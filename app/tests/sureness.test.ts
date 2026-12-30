import { describe, expect, it } from "vitest";
import { aiBetter, leads } from "../src/lib/sureness";

describe("when the AI reader is asked, and when its list is used", () => {
  it("a phone list that leads clearly is sure: no AI read", () => {
    expect(leads([{ score: 60 }, { score: 40 }])).toBe(true);
    expect(leads([{ score: 60 }, { score: 50 }])).toBe(false); // too close to the next
    expect(leads([{ score: 30 }])).toBe(false); // too low
    expect(leads([])).toBe(false);
  });
  it("the AI's list replaces the phone's only when its first wine scores higher", () => {
    expect(aiBetter([{ score: 40 }], [{ score: 90 }])).toBe(true);
    expect(aiBetter([{ score: 40 }], [{ score: 30 }])).toBe(false);
    expect(aiBetter([], [])).toBe(false);
    expect(aiBetter([], [{ score: 20 }])).toBe(true);
  });
});
