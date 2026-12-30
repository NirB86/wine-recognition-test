import { describe, expect, it } from "vitest";
import { Matcher, type WineEntry } from "../src/lib/matcher";
import { matchReading, prefsFrom } from "../src/lib/recognize";

const w = (key: string, winery: string, name: string, type = "Red"): WineEntry =>
  ({ key, winery, name, country: "Spain", region: "Rioja", type, grapes: [], source: "xwines" } as unknown as WineEntry);
const read = (...t: string[]) => ({ onDevice: true, wine_name: t.join(" "), readerWords: t.map((x) => [x, 90]) }) as never;
const top = (xw: Matcher, r: never) => matchReading({ xw, priv: new Matcher([], []) } as never, r, prefsFrom({}, new Set()))[0]?.key;

describe("winery name on the label", () => {
  const xw = new Matcher([
    w("a", "Martinez Lacuesta", "Rioja Crianza"),
    w("b", "Martinez Palacios", "Rioja"),
    w("c", "Bodegas Lan", "Rioja Crianza"),
  ], []);
  it("lifts the winery read over a near tie from a winery that isn't on the label", () => {
    expect(top(xw, read("MARTINEZ", "PALACIOS", "CRIANZA", "RIOJA"))).toBe("b");
  });
  it("finds the winery inside words run together", () => {
    expect(top(xw, read("MARTINEZPALACIOS", "CRIANZA", "RIOJA"))).toBe("b");
  });
  it("leaves the pick alone when no winery is on the label", () => {
    expect(top(xw, read("RIOJA", "CRIANZA"))).not.toBe("b");
  });
});
