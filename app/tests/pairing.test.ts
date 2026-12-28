import { describe, expect, it } from "vitest";
import { dishKinds, grapesToBuy, pairScore } from "../src/lib/pairing";

const cab = { type: "Red", grapes: ["Cabernet Sauvignon"] };
const sb = { type: "White", grapes: ["Sauvignon Blanc"] };
const riesling = { type: "White", grapes: ["Riesling"] };
const port = { type: "Dessert/Port", grapes: ["Touriga Nacional"], name: "Vintage Port" };
const sangio = { type: "Red", grapes: ["Sangiovese"] };
const cava = { type: "Sparkling", grapes: ["Macabeo"] };
const ids = (t: string) => dishKinds(t).map((d) => d.id);

describe("dish pairing", () => {
  it("reads dishes in English and Hebrew", () => {
    expect(ids("entrecote with fries")).toEqual(expect.arrayContaining(["steak", "fried"]));
    expect(ids("סטייק אנטריקוט")).toContain("steak");
    expect(ids("שקשוקה")).toEqual(["tomato"]);
    expect(ids("lamb curry")).toEqual(expect.arrayContaining(["lamb", "spicy"]));
    expect(ids("goat cheese salad")).not.toContain("cheese");
    expect(ids("hamburger")).not.toContain("pork"); // "ham" only as a word
    expect(ids("something unknown")).toEqual([]);
  });
  it("tannic red with steak, never with sushi or curry", () => {
    expect(pairScore(cab, dishKinds("steak")).level).toBe("great");
    expect(pairScore(cab, dishKinds("sushi"))).toMatchObject({ level: "poor", clash: true });
    expect(pairScore(cab, dishKinds("thai curry")).clash).toBe(true);
    expect(pairScore(riesling, dishKinds("thai curry")).level).toBe("great");
  });
  it("tomato wants Sangiovese; chocolate wants port; fried food wants bubbles", () => {
    expect(pairScore(sangio, dishKinds("pizza")).level).toBe("great");
    expect(pairScore(port, dishKinds("chocolate cake")).level).toBe("great");
    expect(pairScore(sb, dishKinds("chocolate cake")).level).toBe("poor");
    expect(pairScore(cava, dishKinds("schnitzel")).level).toBe("great");
  });
  it("suggests grapes to buy, never a clashing one", () => {
    expect(grapesToBuy(dishKinds("steak"))[0]).toBe("Cabernet Sauvignon");
    expect(grapesToBuy(dishKinds("lamb curry"))).not.toContain("Cabernet Sauvignon");
    expect(grapesToBuy(dishKinds("lamb curry"))[0]).toBe("Grenache");
  });
  it("a red without a matching grape only 'would do' with tomato", () => {
    expect(pairScore(cab, dishKinds("shakshuka")).level).toBe("ok");
  });
});
