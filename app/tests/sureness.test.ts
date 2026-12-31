import { describe, expect, it } from "vitest";
import { aiBetter, aiList, leads , unreadColour, preferYours, certainOf, colourChoice } from "../src/lib/sureness";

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

describe("unread colour words and your own wines", () => {
  const w = (key: string, name: string, score: number) => ({ key, name, score });
  it("puts the unmarked red before a white whose Bianco wasn't read", () => {
    const h = [w("b", "Villa Antinori Toscana Bianco", 70), w("r", "Villa Antinori Rosso", 67)];
    expect(unreadColour(h, "villa antinori toscana 2023")[0].key).toBe("r");
  });
  it("keeps the white when Bianco was read", () => {
    const h = [w("b", "Villa Antinori Toscana Bianco", 70), w("r", "Villa Antinori Rosso", 67)];
    expect(unreadColour(h, "villa antinori bianco toscana")[0].key).toBe("b");
  });
  it("Guigal: the Rouge before the Blanc when neither word was read", () => {
    const h = [w("b", "Crozes-Hermitage Blanc", 60), w("r", "Crozes-Hermitage Rouge", 60)];
    expect(unreadColour(h, "e guigal crozes hermitage 2022")[0].key).toBe("r");
  });
  it("a near tie with one of yours: yours leads, but is never certain", () => {
    const h = [w("b", "Crozes-Hermitage Blanc", 99), w("r", "Crozes-Hermitage Rouge", 98)];
    const out = preferYours(h, new Set(["r"]));
    expect(out.yours).toBe(true);
    expect(out.list[0].key).toBe("r");
    expect(leads(out.list)).toBe(true);
    expect(certainOf(out.list)).toBe(false);
  });
  it("no change when two of yours tie, or none", () => {
    const h = [w("a", "A", 60), w("b", "B", 58)];
    expect(preferYours(h, new Set(["a", "b"])).yours).toBe(false);
    expect(preferYours(h, new Set()).yours).toBe(false);
  });
});

describe("red or white?", () => {
  const w = (key: string, name: string, type: string, score: number, winery = "E. Guigal") => ({ key, name, type, score, winery });
  const h = [w("r", "Crozes-Hermitage Rouge", "Red", 60), w("h", "Hermitage", "Red", 55), w("b", "Crozes-Hermitage Blanc", "White", 52)];
  it("asks when one winery's wine comes in two colours and no colour was read", () => {
    expect(colourChoice(h, "e guigal crozes hermitage 2022")?.map((x) => x.key)).toEqual(["r", "b"]);
  });
  it("doesn't ask when a colour word was read", () => {
    expect(colourChoice(h, "e guigal crozes hermitage rouge 2022")).toBeNull();
  });
  it("doesn't ask for one colour, or for another winery's white", () => {
    expect(colourChoice(h.slice(0, 2), "guigal")).toBeNull();
    expect(colourChoice([h[0], w("x", "Blanc", "White", 58, "Other")], "guigal")).toBeNull();
  });
  it("doesn't ask when the other colour scored far lower", () => {
    expect(colourChoice([h[0], w("b", "Crozes-Hermitage Blanc", "White", 20)], "guigal")).toBeNull();
  });
});

describe("aiList: the phone's answer or the AI reader's", () => {
  const w = (key: string, score: number) => ({ key, score });
  it("keeps the phone's list when the AI isn't surer", () => {
    const phone = [w("a", 60)];
    expect(aiList(phone, [w("b", 50)])).toBe(phone);
  });
  it("takes the AI's list when it is surer and doesn't name the phone's wine near its top", () => {
    const ai = [w("b", 80), w("c", 60), w("a", 50)];
    expect(aiList([w("a", 40)], ai)).toBe(ai);
  });
  it("keeps the phone's first wine first when the AI also ranks it close to the top (both agree)", () => {
    const out = aiList([w("emille", 35)], [w("clicquot", 69), w("aubin", 69), w("emille", 65)]);
    expect(out.map((x) => x.key)).toEqual(["emille", "clicquot", "aubin"]);
    expect(out[0].score).toBe(69);
  });
});
