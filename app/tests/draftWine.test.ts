import { describe, expect, it } from "vitest";
import { Drafter } from "../src/lib/draftWine";

const d = new Drafter({
  wineries: ["Ippolito 1845", "Cantine Leonardo da Vinci", "Golan Heights Winery", "Scala"],
  regions: [{ name: "Cirò", country: "Italy" }, { name: "Cirò Classico", country: "Italy" }, { name: "Galilee", country: "Israel" }, { name: "Toscana", country: "Italy" }],
  grapes: ["Gaglioppo", "Merlot", "Cabernet Sauvignon"],
});
const read = (text: string, conf = 90) => text.split(" ").map((t) => [t, conf] as [string, number]);

describe("a private wine drafted from the words read", () => {
  it("Liber Pater: name, known producer, region, country, colour; boilerplate dropped", () => {
    expect(d.draft(read("LIBER PATER CIRÒ Denominazione di Origine Controllata ROSSO CLASSICO SUPERIORE IPPOLITO 1845"))).toEqual({
      name: "Liber Pater", producer: "Ippolito 1845", region: "Cirò", country: "Italy", type: "Red", grapes: [],
    });
  });

  it("prefers the longer region, picks up grapes, and leaves an unknown producer blank", () => {
    const r = d.draft(read("CASA NUOVA Cirò Classico Gaglioppo 2019 13,5% vol 750 ml"));
    expect(r).toMatchObject({ name: "Casa Nuova", producer: "", region: "Cirò Classico", country: "Italy", grapes: ["Gaglioppo"] });
  });

  it("a producer not in the list: the name beside its founding year; a colour word is never a producer", () => {
    const e = new Drafter({ wineries: ["Gran Rosso", "Scala"], regions: [{ name: "Cirò", country: "Italy" }], grapes: [] });
    expect(e.draft(read("LIBER PATER CIRÒ GRAN ROSSO Denominazione di Origine Controllata CLASSICO SUPERIORE IPPOLITO 1845"))).toEqual({
      name: "Liber Pater", producer: "Ippolito 1845", region: "Cirò", country: "Italy", type: "Red", grapes: [],
    });
    expect(e.draft(read("CASA NUOVA Cirò 2019")).producer).toBe("");
  });

  it("ignores words read with low confidence", () => {
    expect(d.draft([["Ee", 30], ["MERLOT", 92], ["xq", 20], ["Galilee", 88], ["Yarden", 91]])).toMatchObject({
      name: "Yarden", region: "Galilee", country: "Israel", grapes: ["Merlot"],
    });
  });
});
