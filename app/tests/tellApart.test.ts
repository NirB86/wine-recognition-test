import { describe, expect, it } from "vitest";
import { tellApart } from "../src/lib/tellApart";

describe("what to look for on the bottle", () => {
  it("names the word only that wine has", () => {
    const h = tellApart([
      { winery: "La Rioja Alta", name: "Viña Alberdi Reserva" },
      { winery: "La Rioja Alta", name: "Viña Ardanza Reserva" },
    ]);
    expect(h).toEqual([{ kind: "has", words: "Alberdi" }, { kind: "has", words: "Ardanza" }]);
  });

  it("when a name is inside another's, says which words this label lacks", () => {
    const h = tellApart([
      { winery: "La Rioja Alta", name: "Viña Ardanza Reserva" },
      { winery: "La Rioja Alta", name: "Viña Ardanza Reserva Selección Especial" },
    ]);
    expect(h[0]).toEqual({ kind: "lacks", words: "Selección Especial" });
    expect(h[1]).toEqual({ kind: "has", words: "Selección Especial" });
  });

  it("puts name words before generic ones, at most three, in label order", () => {
    const [a] = tellApart([
      { winery: "Domaine de Courcel", name: "Pommard Premier Cru 'Grand Clos des Épenots'" },
      { winery: "Comte Armand", name: "Pommard 1er Cru 'Clos des Epeneaux' Monopole" },
    ]);
    expect(a).toEqual({ kind: "has", words: "Courcel Grand Épenots" });
  });

  it("compares with the closest sibling, not an unrelated wine", () => {
    const h = tellApart([
      { winery: "Bodega de Bardos", name: "Reserva" },
      { winery: "Gran Barón", name: "Cava Chardonnay Brut Reserva" },
      { winery: "Barón de Barbón", name: "Rioja Reserva" },
      { winery: "Barón de Barbón", name: "Rioja Gran Reserva" },
    ]);
    expect(h[2]).toEqual({ kind: "lacks", words: "Gran" });
    expect(h[3]).toEqual({ kind: "has", words: "Gran" });
  });

  it("falls back to the region when the names are the same", () => {
    const h = tellApart([
      { winery: "Fortant", name: "Merlot", region: "Pays d'Oc" },
      { winery: "Fortant", name: "Merlot", region: "Languedoc" },
    ]);
    expect(h).toEqual([{ kind: "place", words: "Pays d'Oc" }, { kind: "place", words: "Languedoc" }]);
  });

  it("gives nothing for a single wine", () => {
    expect(tellApart([{ winery: "Muga", name: "Reserva" }])).toEqual([null]);
  });
});
