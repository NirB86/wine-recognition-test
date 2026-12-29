import { describe, expect, it } from "vitest";
import { KINDS, countryFromZone, foodScore, recommend, triedKinds } from "../src/lib/sommelier";

const redLover = [
  { type: "Red", grapes: ["Cabernet Sauvignon"], country: "Israel", region: "", rating: 4.5 },
  { type: "Red", grapes: ["Merlot"], country: "Israel", region: "", rating: 4.2 },
  { type: "Red", grapes: ["Syrah/Shiraz"], country: "", region: "", rating: 4 },
  { type: "White", grapes: ["Sauvignon Blanc"], country: "", region: "", rating: 2.5 },
];

describe("sommelier", () => {
  it("red meat for a red lover: a big red, and an x factor they haven't tried", () => {
    const r = recommend({ occasion: "dinner", food: "steak" }, redLover);
    expect(["Cabernet Sauvignon", "Malbec", "Syrah"]).toContain(r.you[0].name);
    expect(r.insists[0].kind.name).toBe("Tannat");
    expect(r.insists[0].why).toMatch(/grill/);
  });
  it("never pours a clash: no big tannic red with spicy food", () => {
    const r = recommend({ occasion: "dinner", food: "spicy", taste: "bold" }, []);
    for (const k of [...r.you, ...r.classic]) expect(foodScore(k, "spicy")).toBeGreaterThanOrEqual(1);
    expect(r.insists[0].kind.name).toBe("Riesling");
  });
  it("celebrations get bubbles; a date without food gets the moment's pick", () => {
    expect(recommend({ occasion: "celebrate", food: "none", taste: "fruity" }, []).you[0].type).toBe("Sparkling");
    expect(recommend({ occasion: "date", food: "none", taste: "light" }, []).insists[0].kind.name).toBe("Nebbiolo");
  });
  it("what you've tried isn't the x factor, if there's another", () => {
    const tried = triedKinds([...redLover, { type: "Red", grapes: ["Tannat"], country: "", region: "", rating: 4 }]);
    expect(tried.has("tannat")).toBe(true);
    const r = recommend({ occasion: "dinner", food: "steak" }, [...redLover, { type: "Red", grapes: ["Tannat"], country: "", region: "", rating: 4 }]);
    expect(r.insists[0].kind.name).toBe("Nebbiolo");
  });
  it("every kind names a colour the list has", () => {
    for (const k of KINDS) expect(["Red", "White", "Rosé", "Sparkling", "Dessert", "Dessert/Port"]).toContain(k.type);
  });
  it("guesses the country from the time zone", () => {
    expect(countryFromZone("Asia/Jerusalem")).toBe("Israel");
    expect(countryFromZone("America/Chicago")).toBe("United States");
    expect(countryFromZone("Asia/Tokyo")).toBe("");
  });
});
