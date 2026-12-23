import { describe, expect, it } from "vitest";
import { drinkTone, drinkWindow } from "../src/components/CellarBox";

describe("drink-by year", () => {
  it("places this year in the window", () => {
    expect(drinkTone(undefined, undefined, 2026)).toBeNull();
    expect(drinkTone(2028, 2035, 2026)).toBe("wait");
    expect(drinkTone(2020, 2035, 2026)).toBe("ready");
    expect(drinkTone(undefined, 2027, 2026)).toBe("soon");
    expect(drinkTone(undefined, 2026, 2026)).toBe("soon");
    expect(drinkTone(undefined, 2025, 2026)).toBe("past");
  });

  it("says the year", () => {
    expect(drinkWindow({ drinkFrom: 2020, drinkTo: 2035 }, 2026)).toBe("Ready to drink · drink by 2035");
    expect(drinkWindow({ drinkTo: 2027 }, 2026)).toBe("Drink soon: by 2027");
    expect(drinkWindow({ drinkTo: 2026 }, 2026)).toBe("Last year of its window");
    expect(drinkWindow({ drinkTo: 2024 }, 2026)).toBe("Past its window (2024): drink soon");
    expect(drinkWindow({ drinkFrom: 2028, drinkTo: 2035 }, 2026)).toBe("Wait until 2028 · drink by 2035");
  });
});
