import { describe, expect, it } from "vitest";
import { serving } from "../src/lib/serving";

describe("serving", () => {
  it("a young Barolo: room temperature, big glass, decant, wait, avoid fish", () => {
    const s = serving({ type: "Red", grapes: ["Nebbiolo"], body: "Full-bodied", year: 2022 }, 2026);
    expect(s.temp.c).toBe("16–18 °C");
    expect(s.decant).toMatch(/1–2 hours/);
    expect(s.drink.verdict).toBe("wait");
    expect(s.avoid.join(" ")).toMatch(/fish/);
    expect(s.food[0]).toMatch(/risotto/i);
  });
  it("a Sauvignon Blanc: cold, no decanting, drink young", () => {
    const s = serving({ type: "White", grapes: ["Sauvignon Blanc"], body: "Light-bodied", year: 2025, food: ["Shellfish"] }, 2026);
    expect(s.temp.c).toBe("7–10 °C");
    expect(s.decant).toBeNull();
    expect(s.drink.verdict).toBe("now");
    expect(s.food).toContain("Shellfish");
  });
  it("Champagne NV: very cold, how to open, ready now", () => {
    const s = serving({ type: "Sparkling", grapes: ["Chardonnay", "Pinot Noir"], year: 0 }, 2026);
    expect(s.temp.c).toBe("6–8 °C");
    expect(s.open).toMatch(/turn the bottle/);
    expect(s.drink.verdict).toBe("any");
  });
  it("an old red: decant off the sediment, probably past its best", () => {
    const s = serving({ type: "Red", grapes: ["Merlot"], body: "Medium-bodied", year: 2004 }, 2026);
    expect(s.decantShort).toBe("decant off the sediment");
    expect(s.drink.verdict).toBe("past");
  });
  it("strong wines warn about chilli", () => {
    const s = serving({ type: "White", grapes: ["Chardonnay"], body: "Full-bodied", abv: 15, year: 2023 }, 2026);
    expect(s.avoid.join(" ")).toMatch(/15% alcohol/);
  });
});
