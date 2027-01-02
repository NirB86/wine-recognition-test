import { describe, expect, it } from "vitest";
import { askFor, foodWords, mealFit } from "../src/lib/sommelier";

describe("the wines named aren't there", () => {
  it("says what to ask for: a style and kinds of it", () => {
    expect(askFor(["sauvblanc", "assyrtiko", "cab"])).toEqual({ style: "a crisp, dry white", names: ["Sauvignon Blanc", "Assyrtiko"] });
    expect(askFor(["cab", "malbec", "syrah"])?.style).toBe("a full-bodied red");
    expect(askFor(["pinot"])?.style).toBe("a light, fresh red");
    expect(askFor(["asked-0"])).toBeNull();
  });
  it("rates a wine on the list for the meal, and says nothing with no food", () => {
    expect(["great", "good"]).toContain(mealFit({ type: "Red", grapes: ["Cabernet Sauvignon"] }, "steak")?.level);
    expect(["ok", "poor"]).toContain(mealFit({ type: "White", grapes: ["Moscato"] }, "steak")?.level);
    expect(mealFit({ type: "Red", grapes: ["Merlot"] }, "none")).toBeNull();
  });
  it("names the meal", () => {
    expect(foodWords("mix:steak,whitefish", (s) => s)).toBe("Red meat + Fish");
  });
});
