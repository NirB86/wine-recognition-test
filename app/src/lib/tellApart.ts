// When the reader isn't sure, the scan screen lists a few wines, often from the same producer.
// For each one, find what to look for on the bottle: the words only that wine has ("Ardanza" vs
// "Alberdi"), or, when its name is part of another's, the words its label won't have.
import { GENERIC, norm, STOPWORDS } from "./normalize";

export interface Named { winery: string; name: string; region?: string | null; type?: string | null }
export type Hint =
  | { kind: "has"; words: string }      // Look for "Ardanza"
  | { kind: "lacks"; words: string }    // No "Selección Especial" on the label
  | { kind: "place"; words: string }    // From Rioja (names the same, places differ)
  | null;

/** Words of a name as printed, each with its compare form. Quotes and brackets go. */
function words(text: string): { show: string; key: string }[] {
  return text.split(/\s+/)
    .map((w) => w.replace(/^[('"‘“«]+|[)'"’”»,.;:]+$/g, ""))
    .map((show) => ({ show, key: norm(show) }))
    .filter((w) => w.key && !STOPWORDS.has(w.key));
}

const MAX_WORDS = 3;
const overlap = (a: Set<string>, b: Set<string>) => [...a].filter((k) => b.has(k)).length;
const pick = (ws: { show: string; key: string }[]) => {
  // Name words before generic ones (Reserva…), keeping label order, at most three.
  const keep = new Set([...ws.filter((w) => !GENERIC.has(w.key)), ...ws.filter((w) => GENERIC.has(w.key))].slice(0, MAX_WORDS));
  return ws.filter((w) => keep.has(w)).map((w) => w.show).join(" ");
};

export function tellApart(list: Named[]): Hint[] {
  if (list.length < 2) return list.map(() => null);
  const sets = list.map((c) => words(`${c.winery} ${c.name}`));
  const keys = sets.map((ws) => new Set(ws.map((w) => w.key)));
  return list.map((c, i) => {
    const others = keys.filter((_, j) => j !== i);
    // 1. Words no other wine on the list has.
    const own = sets[i].filter((w, at, all) => others.every((o) => !o.has(w.key)) && all.findIndex((x) => x.key === w.key) === at);
    if (own.length) return { kind: "has", words: pick(own) };
    // 2. Against its closest sibling (most words shared): what only this one has, else what it lacks.
    const j = list.map((_, k) => k).filter((k) => k !== i)
      .sort((a, b) => overlap(keys[i], keys[b]) - overlap(keys[i], keys[a]))[0];
    const mine = sets[i].filter((w) => !keys[j].has(w.key));
    if (mine.length) return { kind: "has", words: pick(mine) };
    const theirs = sets[j].filter((w) => !keys[i].has(w.key));
    if (theirs.length) return { kind: "lacks", words: pick(theirs) };
    // 3. Same words (same name in two places): the region tells them apart.
    const region = c.region?.trim();
    if (region && list.every((o, j) => j === i || (o.region ?? "").trim() !== region)) return { kind: "place", words: region };
    return null;
  });
}
