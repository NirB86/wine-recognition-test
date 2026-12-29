import { describe, expect, it } from "vitest";
import { KINDS, cellarScore, classicWhy, dishOf, fromHome, foodScore, seasonOf, voiceOf, youWhy, recommend, triedKinds } from "../src/lib/sommelier";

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
  it("knows the season where you are", () => {
    expect(seasonOf("Israel", new Date(2026, 6, 15))).toBe("summer");
    expect(seasonOf("Israel", new Date(2026, 11, 29))).toBe("winter");
    expect(seasonOf("Australia", new Date(2026, 11, 29))).toBe("summer");
    expect(seasonOf("France", new Date(2026, 3, 10))).toBe("");
    expect(seasonOf("", new Date(2026, 6, 1))).toBe("");
  });
  it("leans fresher in the heat", () => {
    const summer = recommend({ occasion: "dinner", food: "chicken", season: "summer" }, []).you[0];
    expect(["White", "Rosé", "Sparkling"]).toContain(summer.type);
  });
  it("offers a cellar bottle only when it goes with the food", () => {
    expect(cellarScore({ type: "Red", grapes: ["Merlot"] }, { occasion: "dinner", food: "steak" })).toBeGreaterThan(0);
    expect(cellarScore({ type: "Red", grapes: ["Cabernet Sauvignon"] }, { occasion: "dinner", food: "spicy" })).toBe(0);
    expect(cellarScore({ type: "Sparkling", grapes: [] }, { occasion: "celebrate", food: "none" })).toBeGreaterThan(0);
  });
  it("reads a typed dish", () => {
    expect(dishOf("lamb curry").map((d) => d.id)).toEqual(expect.arrayContaining(["spicy", "lamb"]));
    expect(dishOf("none")).toEqual([]);
    const r = recommend({ occasion: "dinner", food: "lamb curry" }, []);
    for (const k of r.you) expect(foodScore(k, "lamb curry")).toBeGreaterThanOrEqual(1);
    expect(recommend({ occasion: "dinner", food: "duck breast" }, []).insists[0]).toBeTruthy();
  });
  it("gives every kind the sommelier's own words, on every card", () => {
    for (const k of KINDS) expect(voiceOf(k.id)).not.toBe("");
    const a = { occasion: "dinner" as const, food: "steak" }, r = recommend(a, []);
    expect(youWhy(r.you[0], a, [])).toContain(voiceOf(r.you[0].id));
    expect(classicWhy(r.classic[0], a)).toHaveLength(2);
  });
  it("listens to not for me", () => {
    const a = { occasion: "dinner" as const, food: "steak" };
    const first = recommend(a, []).you[0];
    const once = recommend(a, [], { [first.id]: 1 });
    expect(once.insists.map((x) => x.kind.id)).not.toContain(first.id);
    const twice = recommend(a, [], { [first.id]: 2 });
    expect([...twice.you, ...twice.classic].map((k) => k.id)).not.toContain(first.id);
  });
  it("names a grape's home only for a bottle from there", () => {
    expect(fromHome("assyrtiko", "Greece")).toBe(true);
    expect(fromHome("assyrtiko", "France")).toBe(false);
    expect(fromHome("cab", "France")).toBe(true);
  });
  it("knows where wines are at home", async () => {
    const { areaOf, homesOf, globalHome } = await import("../src/lib/areas");
    expect(areaOf("France", "Saint-Julien")).toBe("fr-bdx");
    expect(areaOf("France", "Gevrey-Chambertin 1er Cru")).toBe("fr-bur");
    expect(areaOf("Italy", "Montepulciano d'Abruzzo")).toBe("it-abr");
    expect(areaOf("Italy", "Vino Nobile di Montepulciano")).toBe("it-tus");
    expect(areaOf("Italy", "Venezia Giulia")).toBe("it-ne");
    expect(areaOf("Spain", "Castilla y León")).toBe("es-cyl");
    expect(areaOf("Israel", "Galilee")).toBe("");
    expect(homesOf("France", "pinot")).toContain("fr-bur");
    expect(globalHome("malbec")?.country).toBe("Argentina");
  });
});
