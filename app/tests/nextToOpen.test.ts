import { describe, expect, it } from "vitest";
import { nextToOpen } from "../src/lib/nextToOpen";

const i = (key: string, bottles: number, drinkBy: number | null, rating: number | null, last = "2026-12-01") => ({ key, bottles, drinkBy, rating, last });

describe("nextToOpen", () => {
  it("nothing in stock: nothing to suggest", () => {
    expect(nextToOpen([i("a", 0, 2026, 5)], 2026)).toBeNull();
  });
  it("a bottle due soon comes first, the earliest window first", () => {
    const r = nextToOpen([i("best", 2, null, 5), i("late", 1, 2027, 3), i("now", 1, 2026, 3)], 2026)!;
    expect(r.item.key).toBe("now");
    expect(r.why).toEqual({ kind: "soon", year: 2026 });
  });
  it("past its window says so", () => {
    expect(nextToOpen([i("old", 1, 2024, 4)], 2026)!.why).toEqual({ kind: "past", year: 2024 });
  });
  it("else the best rated in stock; bottles far from their window wait", () => {
    const r = nextToOpen([i("a", 1, 2032, 3.5), i("b", 3, null, 4.5), i("c", 1, null, null)], 2026)!;
    expect(r.item.key).toBe("b");
    expect(r.why).toEqual({ kind: "best", rating: 4.5 });
  });
  it("else the newest bottle", () => {
    const r = nextToOpen([i("old", 1, null, null, "2026-11-01"), i("new", 2, null, null, "2026-12-20")], 2026)!;
    expect(r.item.key).toBe("new");
    expect(r.why).toEqual({ kind: "waiting", bottles: 2 });
  });
});
