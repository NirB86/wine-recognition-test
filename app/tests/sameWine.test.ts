import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SAME_WINE } from "../src/lib/sameWine";
import { onceEach } from "../src/lib/recognize";
import { isKosher, pricesOf, setShelf } from "../src/lib/shelf";
import { expand, type Dataset } from "../src/lib/dataset";

const d = JSON.parse(readFileSync("public/data/wines.json", "utf8")) as Dataset;
const byKey = new Map(expand(d).map((e) => [e.key, e]));

describe("one wine under two names", () => {
  it("every pair names two wines in the list, of one colour, and a kept wine is never merged away", () => {
    for (const [from, to] of Object.entries(SAME_WINE)) {
      const a = byKey.get(from), b = byKey.get(to);
      expect(a, from).toBeTruthy(); expect(b, to).toBeTruthy();
      if (a!.type && b!.type) expect(a!.type, from).toBe(b!.type);
      expect(SAME_WINE[to], to).toBeUndefined();
    }
  });
  it("search shows the kept one only", () => {
    const list = [byKey.get("x:169005")!, byKey.get("x:167497")!];
    expect(onceEach(list).map((e) => e.key)).toEqual(["x:167497"]);
  });
  it("the kept one takes the other's prices and kosher mark, one price per chain", () => {
    setShelf({ updated: "2027-01-01", chains: ["A", "B"], prices: { "498313747": [[0, 30, 750, "d"], [1, 28, 750, "d"]], "233034441": [[0, 32, 750, "d"]] }, kosher: [498313747] });
    expect(pricesOf("x:233034441").map((p) => `${p.chain}${p.price}`)).toEqual(["B28", "A30"]);
    expect(isKosher("x:233034441")).toBe(true);
    setShelf(null);
  });
});
