import { describe, expect, it } from "vitest";
import { quizSeeds, quizStars, styleWords } from "../src/lib/quiz";
import { fitOf } from "../src/lib/match";

const bold = { coffee: ["espresso"], fruit: ["dark"], chocolate: ["dark"], smell: ["vanilla"], drink: ["red"] };
const fresh = { coffee: ["milk"], fruit: ["citrus"], chocolate: ["white"], smell: ["grass"], drink: ["white", "sparkling"] };

describe("taste quiz", () => {
  it("bold answers put big reds first; fresh answers put crisp whites first", () => {
    expect(quizStars(bold).slice(0, 2).map((g) => g.grape)).toContain("Cabernet Sauvignon");
    expect(quizStars(fresh)[0].grape).toBe("Sauvignon Blanc");
    expect(styleWords(bold)).toContain("bold, full-bodied reds");
    expect(styleWords(fresh)).toContain("crisp, zesty whites");
  });
  it("makes the style % work with no ratings, quoting the quiz", () => {
    const seeds = quizSeeds(bold, 0);
    const cab = fitOf({ type: "Red", grapes: ["Cabernet Sauvignon"] }, seeds)!;
    const sb = fitOf({ type: "White", grapes: ["Sauvignon Blanc"] }, seeds)!;
    expect(cab.pct).toBeGreaterThan(sb.pct + 20);
    expect(cab.because[0].kind).toBe("quiz");
  });
  it("your own stars win over the quiz", () => {
    // the quiz says bold reds; you actually rated three Cabernets low
    const mine = [1, 2, 3].map((i) => ({ key: "c" + i, type: "Red", grapes: ["Cabernet Sauvignon"], country: "Chile", region: "", rating: 2 }));
    const fit = fitOf({ type: "Red", grapes: ["Cabernet Sauvignon"] }, [...mine, ...quizSeeds(bold, 3)])!;
    expect(fit.stars).toBeLessThan(3);
    expect(fit.because[0]).toMatchObject({ kind: "grape", n: 3 });
    expect(quizSeeds(bold, 30)).toEqual([]);
  });
});
