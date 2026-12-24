import { describe, expect, it } from "vitest";
import { labelWords, learn, mergeLearned, recall, share } from "../src/lib/learned";
import { nearBonus, prefsFrom } from "../src/lib/recognize";
import type { WineEntry } from "../src/lib/matcher";

describe("learning from confirmed scans", () => {
  const read = (s: string, c = 90) => s.split(" ").map((t) => [t, c] as [string, number]);

  it("keeps the words worth remembering", () => {
    expect(labelWords(read("LIBER PATER 2019 ippolito ab cirò"))).toEqual(["liber", "pater", "ippolito", "ciro"]);
    expect(labelWords([["liber", 90], ["pater", 30]])).toEqual(["liber"]);
  });

  it("finds a label read the same way again, misreadings and all", () => {
    const all = learn({}, "x:1", labelWords(read("CHATEAU MOUTONNE PAUILLAC GRAND VIN")));
    expect(recall(labelWords(read("CHATEAU MOUTONNE PAUILLAC")), all)[0]?.key).toBe("x:1");
    expect(recall(labelWords(read("CHATEAU MOUTONNF PAUILAC GRAND")), all)[0]?.key).toBe("x:1");
  });

  it("doesn't take another wine that shares a word or two", () => {
    const all = learn({}, "x:1", labelWords(read("CHATEAU MOUTONNE PAUILLAC GRAND VIN")));
    expect(recall(labelWords(read("CHATEAU LATOUR PAUILLAC")), all)).toEqual([]);
    // Three common words in common are not enough when none is distinctive.
    const oregon = learn({}, "x:2", ["pinot", "oregon", "noir"]);
    expect(recall(["oregon", "pinot", "noir", "dundee"], oregon, (w) => !["pinot", "noir", "oregon"].includes(w))).toEqual([]);
    expect(share(["a"], [])).toBe(0);
  });

  it("keeps a few readings per wine, and yours ahead of shared ones", () => {
    let all = {};
    for (const s of ["aaa bbb ccc", "ddd eee fff", "ggg hhh iii", "jjj kkk lll"]) all = learn(all, "x:1", s.split(" "));
    expect((all as Record<string, string[][]>)["x:1"]).toHaveLength(3);
    expect(mergeLearned({ "x:1": [["mine", "words"]] }, { "x:1": [["their", "words"]], "x:2": [["x", "y"]] })).toEqual({
      "x:1": [["mine", "words"], ["their", "words"]], "x:2": [["x", "y"]],
    });
  });
});

describe("near-tie preferences", () => {
  const w = (o: Partial<WineEntry>): WineEntry => ({ key: "x:9", source: "xwines", name: "", winery: "", country: "France", region: "", type: "Red", grapes: [], vintages: [], ...o });
  it("adds a little for wines you have, friends had, well known, and from where you live", () => {
    const p = prefsFrom({ friends: ["x:2"], home: "Israel" }, new Set(["x:1"]));
    expect(nearBonus(w({ key: "x:1" }), p)).toBe(3);
    expect(nearBonus(w({ key: "x:2" }), p)).toBe(2);
    expect(nearBonus(w({ pop: 15 }), p)).toBe(3);
    expect(nearBonus(w({ country: "Israel" }), p)).toBe(1);
    expect(nearBonus(w({}), p)).toBe(0);
  });
  it("never adds enough to beat a clearly better read", () => {
    const p = prefsFrom({ friends: ["x:1"], home: "France" }, new Set(["x:1"]));
    expect(nearBonus(w({ key: "x:1", pop: 15 }), p)).toBeLessThanOrEqual(7);
  });
});
