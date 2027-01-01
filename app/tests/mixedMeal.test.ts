import { describe, expect, it } from "vitest";
import { classicWhy, dishOf, KINDS, recommend, splitMeal, type Answers } from "../src/lib/sommelier";

const meal = (food: string): Answers => ({ occasion: "dinner" as Answers["occasion"], food });

describe("mixed meal", () => {
  it("reads the buttons' mix", () => {
    expect(dishOf("mix:whitefish,cheese").map((d) => d.id)).toEqual(["whitefish", "cheese"]);
  });
  it("fish and cheese: one white wine for both, no split", () => {
    const r = recommend(meal("mix:whitefish,cheese"), []);
    expect(r.split).toBeNull();
    expect(r.you.slice(0, 3).every((k) => k.type === "White")).toBe(true);
    expect(r.you.some((k) => k.id === "port")).toBe(false);
  });
  it("steak and fish: says so and names a wine for each dish", () => {
    const s = splitMeal(meal("mix:steak,whitefish"), [])!;
    expect(s.map((x) => x.dish.id)).toEqual(["steak", "whitefish"]);
    expect(s[0].kind.type).toBe("Red");
    expect(s[1].kind.type).not.toBe("Red");
  });
  it("a white's reason is the fish's rule, not the steak's", () => {
    const grigio = KINDS.find((k) => k.id === "pinotgrigio")!;
    const cab = KINDS.find((k) => k.id === "cab")!;
    const a = meal("mix:steak,whitefish");
    expect(classicWhy(grigio, a)[0]).toBe(dishOf("whitefish")[0].why);
    expect(classicWhy(cab, a)[0]).toBe(dishOf("steak")[0].why);
  });
  it("one dish never splits", () => {
    expect(splitMeal(meal("steak"), [])).toBeNull();
  });
});
