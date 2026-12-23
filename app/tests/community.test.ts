import { describe, expect, it } from "vitest";
import { friendsFavourites, friendsOn, sharedEntries, tasteMatch, type FriendTasting } from "../src/lib/community";

const t = (friend: string, wine_key: string, rating: number, date = "2026-12-01"): FriendTasting =>
  ({ friend, friend_name: friend.toUpperCase(), wine_key, wine_name: "", winery: "", year: 2020, rating, date, notes: null });

describe("friends", () => {
  it("lists a wine's friend tastings, newest first", () => {
    const all = [t("a", "x:1", 4, "2026-01-01"), t("b", "x:1", 3, "2026-05-01"), t("a", "x:2", 5)];
    expect(friendsOn(all, "x:1").map((x) => x.friend)).toEqual(["b", "a"]);
  });
  it("ranks friends by how close their stars are, over 3+ shared wines", () => {
    const mine = [{ wineKey: "x:1", rating: 4 }, { wineKey: "x:2", rating: 3 }, { wineKey: "x:3", rating: 5 }];
    const theirs = [
      t("a", "x:1", 4), t("a", "x:2", 3), t("a", "x:3", 4), // 1/3 star apart on average
      t("b", "x:1", 2), t("b", "x:2", 5), t("b", "x:3", 3), // 2 stars apart
      t("c", "x:1", 4), t("c", "x:2", 3), // only 2 in common
    ];
    const r = tasteMatch(mine, theirs);
    expect(r.map((x) => x.friend)).toEqual(["a", "b"]);
    expect(r[0].match).toBe(92);
    expect(r[1].match).toBe(50);
  });
  it("suggests what friends loved that you haven't tasted", () => {
    const all = [t("a", "x:1", 5), t("b", "x:2", 4.5), t("a", "x:3", 4), t("b", "x:9", 5)];
    expect(friendsFavourites(all, new Set(["x:9"])).map((x) => x.wine_key)).toEqual(["x:1", "x:2"]);
  });
});

describe("shared list", () => {
  it("adds others' wines to search and their barcodes, skipping your own", () => {
    const row = (o: Partial<Parameters<typeof sharedEntries>[0][0]>) =>
      ({ id: "", key: "", name: "", winery: "", country: "", region: "", type: "", grapes: [], barcodes: [], mine: false, ...o });
    const { entries, barcodes } = sharedEntries([
      row({ id: "s:abc", key: "p:1", name: "Liber Pater", winery: "Ippolito 1845", barcodes: ["8001234567890"] }),
      row({ id: "x:5", key: "x:5", barcodes: ["7891234567895"] }),
      row({ id: "s:mine", key: "p:2", name: "Mine", mine: true, barcodes: ["111"] }),
    ]);
    expect(entries.map((e) => [e.key, e.name, e.origin])).toEqual([["s:abc", "Liber Pater", 3]]);
    expect(barcodes).toEqual({ "8001234567890": "s:abc", "7891234567895": "x:5" });
  });
});
