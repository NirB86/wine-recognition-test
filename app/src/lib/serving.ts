// How to serve a wine: temperature, glass, decanting, when to drink, food, what to avoid, leftovers.
// Worked out on the phone from what the wine list knows (style, grapes, body, acidity, alcohol, the
// X-Wines food matches and the vintage), with common sommelier rules for each grape. No Claude needed.

import { tk, tr } from "./i18n";
import { notesOf, type Notes } from "./grapeNotes";

/**
 * Port and other fortified wines by style. Ruby and vintage port are served cool, tawny and white port
 * chilled, fino and manzanilla sherry cold; one "16–18 °C" for every port was too warm for most of them.
 */
function fortifiedTemp(name: string): { c: string; tip: string } {
  const n = name.toLowerCase();
  if (/white port|porto branco|lágrima|fino|manzanilla/.test(n)) return { c: "6–8 °C", tip: tr("Well chilled, like a white: 3 hours in the fridge.") };
  if (/tawny|colheita|טוני|amontillado/.test(n)) return { c: "10–14 °C", tip: tr("Chilled: about 1–2 hours in the fridge.") };
  if (/vintage|lbv|late bottled|ruby|oloroso/.test(n)) return { c: "14–16 °C", tip: tr("Cool, below room temperature: 30–45 minutes in the fridge.") };
  return { c: "10–14 °C", tip: tr("Chilled: about 1–2 hours in the fridge. A rich vintage-style port can be a little warmer.") };
}

export interface ServeInput {
  type: string; // Red, White, Rosé, Sparkling, Dessert, Dessert/Port, Fortified
  grapes: string[];
  body?: string; // Very light-bodied … Very full-bodied
  acidity?: string; // Low, Medium, High
  abv?: number | null;
  food?: string[]; // X-Wines "harmonize"
  year?: number | null; // 0 = non-vintage
  name?: string;
  region?: string;
}

export interface Serving {
  temp: { c: string; tip: string };
  /** What to expect: aromas, taste and the feel on the tongue (lib/grapeNotes.ts). */
  notes: Notes;
  glass: string;
  decant: string | null;
  /** Decanting in two or three words, for one-line summaries. */
  decantShort: string | null;
  /** How long to decant, in a word or two, for the share picture ("1 h", "Gently"). */
  decantCard: string | null;
  open: string | null;
  drink: { verdict: "now" | "wait" | "soon" | "past" | "any"; text: string };
  /** The usual drinking window for this style and grape, in years; null without a vintage. */
  window: { from: number; to: number } | null;
  food: string[]; // dishes to try
  avoid: string[]; // with a reason each
  leftovers: string;
}

type Grape = {
  tannin: 0 | 1 | 2 | 3; // 0 none (whites), 3 very firm
  age: [number, number]; // drink from / best by, years after the vintage
  dishes: string[];
  avoid?: string[];
};

// Grape names as X-Wines spells them (lower case); several spellings map to one profile.
const G: Record<string, Grape> = {
  "cabernet sauvignon": { tannin: 3, age: [3, 15], dishes: [tk("Grilled ribeye or steak"), tk("Roast lamb with rosemary"), tk("Hard aged cheese such as cheddar or Manchego"), tk("Mushroom and beef pie")] },
  merlot: { tannin: 2, age: [2, 10], dishes: [tk("Roast chicken or duck"), tk("Mushroom risotto"), tk("Lasagne or meaty pasta"), tk("Pork tenderloin")] },
  "pinot noir": { tannin: 1, age: [2, 10], dishes: [tk("Roast duck or chicken"), tk("Salmon or tuna steak"), tk("Mushroom dishes"), tk("Soft cheeses like Brie")] },
  "syrah/shiraz": { tannin: 3, age: [3, 12], dishes: [tk("Barbecue and grilled sausages"), tk("Lamb with spices"), tk("Beef stew"), tk("Smoked meats")] },
  malbec: { tannin: 2, age: [2, 10], dishes: [tk("Grilled steak (asado)"), tk("Burgers"), tk("Empanadas"), tk("Chimichurri dishes")] },
  tempranillo: { tannin: 2, age: [3, 15], dishes: [tk("Roast lamb"), tk("Chorizo and Iberian ham"), tk("Paella with meat"), tk("Manchego")] },
  sangiovese: { tannin: 2, age: [3, 12], dishes: [tk("Pizza and tomato pasta"), tk("Bistecca or grilled steak"), tk("Pecorino and Parmesan"), tk("Wild boar ragù")] },
  nebbiolo: { tannin: 3, age: [6, 25], dishes: [tk("Truffle or mushroom risotto"), tk("Braised beef"), tk("Game"), tk("Aged Parmesan")] },
  grenache: { tannin: 1, age: [2, 10], dishes: [tk("Roast lamb with herbs"), tk("Ratatouille"), tk("Grilled vegetables"), tk("Charcuterie")] },
  "garnacha": { tannin: 1, age: [2, 10], dishes: [tk("Roast lamb with herbs"), tk("Grilled vegetables"), tk("Charcuterie")] },
  zinfandel: { tannin: 2, age: [2, 8], dishes: [tk("Barbecue ribs"), tk("Burgers"), tk("Pulled pork"), tk("Pizza")] },
  primitivo: { tannin: 2, age: [2, 8], dishes: [tk("Barbecue ribs"), tk("Pizza"), tk("Meatballs in tomato sauce")] },
  "cabernet franc": { tannin: 2, age: [2, 10], dishes: [tk("Roast pork"), tk("Herb-crusted lamb"), tk("Goat cheese"), tk("Grilled vegetables")] },
  carmenere: { tannin: 2, age: [2, 8], dishes: [tk("Grilled meats"), tk("Chilli con carne (mild)"), tk("Roasted peppers")] },
  "carménère": { tannin: 2, age: [2, 8], dishes: [tk("Grilled meats"), tk("Chilli con carne (mild)"), tk("Roasted peppers")] },
  tannat: { tannin: 3, age: [4, 15], dishes: [tk("Grilled beef"), tk("Cassoulet"), tk("Hard cheeses")] },
  "touriga nacional": { tannin: 3, age: [4, 15], dishes: [tk("Roast lamb or goat"), tk("Beef stew"), tk("Hard cheeses")] },
  "montepulciano": { tannin: 2, age: [2, 8], dishes: [tk("Pizza"), tk("Pasta with meat sauce"), tk("Grilled lamb")] },
  barbera: { tannin: 1, age: [1, 6], dishes: [tk("Pizza and tomato pasta"), tk("Salami"), tk("Mushroom dishes")] },
  "corvina": { tannin: 2, age: [3, 15], dishes: [tk("Braised beef"), tk("Game"), tk("Aged cheeses")] },
  gamay: { tannin: 1, age: [1, 4], dishes: [tk("Charcuterie"), tk("Roast chicken"), tk("Salmon"), tk("Picnic food")] },
  pinotage: { tannin: 2, age: [2, 8], dishes: [tk("Barbecue (braai)"), tk("Smoked meats"), tk("Game sausages")] },
  "petit verdot": { tannin: 3, age: [4, 15], dishes: [tk("Grilled steak"), tk("Lamb"), tk("Hard cheeses")] },
  mourvedre: { tannin: 3, age: [4, 15], dishes: [tk("Lamb stew"), tk("Game"), tk("Grilled meats")] },
  "mourvèdre": { tannin: 3, age: [4, 15], dishes: [tk("Lamb stew"), tk("Game"), tk("Grilled meats")] },
  "carignan/cariñena": { tannin: 2, age: [2, 10], dishes: [tk("Lamb stew"), tk("Grilled meats"), tk("Charcuterie")] },
  carignan: { tannin: 2, age: [2, 10], dishes: [tk("Lamb stew"), tk("Grilled meats"), tk("Charcuterie")] },
  "petite sirah": { tannin: 3, age: [3, 15], dishes: [tk("Barbecue and grilled sausages"), tk("Beef stew"), tk("Smoked meats")] },
  marselan: { tannin: 2, age: [2, 8], dishes: [tk("Grilled meats"), tk("Roast lamb with herbs"), tk("Charcuterie")] },
  argaman: { tannin: 2, age: [1, 6], dishes: [tk("Grilled meats"), tk("Pasta with meat sauce"), tk("Pizza")] },
  dolcetto: { tannin: 2, age: [1, 5], dishes: [tk("Pizza and tomato pasta"), tk("Salami"), tk("Mushroom dishes")] },
  cinsault: { tannin: 1, age: [1, 5], dishes: [tk("Charcuterie"), tk("Grilled vegetables"), tk("Roast chicken")] },
  "nero d'avola": { tannin: 2, age: [2, 8], dishes: [tk("Pizza"), tk("Pasta with meat sauce"), tk("Grilled lamb")] },
  aglianico: { tannin: 3, age: [5, 20], dishes: [tk("Braised beef"), tk("Game"), tk("Aged cheeses")] },
  "ancellotta": { tannin: 2, age: [1, 5], dishes: [tk("Pasta with meat sauce"), tk("Pizza")] },

  chardonnay: { tannin: 0, age: [1, 6], dishes: [tk("Roast chicken"), tk("Lobster or crab with butter"), tk("Creamy pasta"), tk("Salmon")] },
  "sauvignon blanc": { tannin: 0, age: [0, 3], dishes: [tk("Goat cheese salad"), tk("Asparagus"), tk("Seafood and oysters"), tk("Thai salads with herbs")] },
  riesling: { tannin: 0, age: [1, 15], dishes: [tk("Thai or Indian food, gently spiced"), tk("Pork with apple"), tk("Smoked fish"), tk("Sushi")] },
  "pinot grigio": { tannin: 0, age: [0, 3], dishes: [tk("Light fish"), tk("Salads"), tk("Seafood pasta"), tk("Antipasti")] },
  "pinot gris": { tannin: 0, age: [1, 5], dishes: [tk("Pork"), tk("Mushroom dishes"), tk("Mildly spiced Asian food")] },
  "chenin blanc": { tannin: 0, age: [1, 10], dishes: [tk("Pork belly"), tk("Chicken in cream sauce"), tk("Thai curry (mild)"), tk("Goat cheese")] },
  viognier: { tannin: 0, age: [0, 4], dishes: [tk("Apricot-glazed chicken"), tk("Mild curry"), tk("Lobster")] },
  "gewürztraminer": { tannin: 0, age: [1, 6], dishes: [tk("Spiced Asian dishes"), tk("Munster cheese"), tk("Moroccan tagine")] },
  gewurztraminer: { tannin: 0, age: [1, 6], dishes: [tk("Spiced Asian dishes"), tk("Munster cheese"), tk("Moroccan tagine")] },
  albariño: { tannin: 0, age: [0, 3], dishes: [tk("Grilled octopus"), tk("Shellfish"), tk("Ceviche"), tk("White fish")] },
  albarino: { tannin: 0, age: [0, 3], dishes: [tk("Grilled octopus"), tk("Shellfish"), tk("Ceviche")] },
  "grüner veltliner": { tannin: 0, age: [0, 5], dishes: [tk("Schnitzel"), tk("Asparagus and green vegetables"), tk("Sushi")] },
  semillon: { tannin: 0, age: [2, 12], dishes: [tk("White fish with butter sauce"), tk("Roast chicken"), tk("Seafood")] },
  "sémillon": { tannin: 0, age: [2, 12], dishes: [tk("White fish with butter sauce"), tk("Roast chicken"), tk("Seafood")] },
  verdejo: { tannin: 0, age: [0, 3], dishes: [tk("Tapas"), tk("White fish"), tk("Salads")] },
  vermentino: { tannin: 0, age: [0, 3], dishes: [tk("Pesto pasta"), tk("Grilled fish"), tk("Seafood")] },
  "muscat/moscato": { tannin: 0, age: [0, 3], dishes: [tk("Fruit desserts"), tk("Fresh fruit"), tk("Light cakes")] },
  "muscat/moscato bianco": { tannin: 0, age: [0, 3], dishes: [tk("Fruit desserts"), tk("Fresh fruit"), tk("Light cakes")] },
  "arinto de bucelas": { tannin: 0, age: [0, 4], dishes: [tk("Grilled sardines"), tk("Seafood"), tk("Salads")] },
  loureiro: { tannin: 0, age: [0, 2], dishes: [tk("Shellfish"), tk("Light fish"), tk("Salads")] },
  colombard: { tannin: 0, age: [0, 2], dishes: [tk("Light fish"), tk("Salads"), tk("Seafood")] },
  "french colombard": { tannin: 0, age: [0, 2], dishes: [tk("Light fish"), tk("Salads"), tk("Seafood")] },
  "emerald riesling": { tannin: 0, age: [0, 2], dishes: [tk("Salads"), tk("Light fish"), tk("Sushi")] },
  roussanne: { tannin: 0, age: [1, 6], dishes: [tk("Roast chicken"), tk("White fish with butter sauce"), tk("Mushroom dishes")] },
  marsanne: { tannin: 0, age: [1, 6], dishes: [tk("Roast chicken"), tk("White fish with butter sauce"), tk("Creamy pasta")] },
  "grenache blanc": { tannin: 0, age: [0, 4], dishes: [tk("Grilled fish"), tk("Seafood"), tk("Mediterranean mezze")] },
  verdelho: { tannin: 0, age: [0, 4], dishes: [tk("Seafood"), tk("Mildly spicy food"), tk("Salads")] },
  "muscat of alexandria": { tannin: 0, age: [0, 3], dishes: [tk("Fruit desserts"), tk("Fresh fruit"), tk("Light cakes")] },
  torrontés: { tannin: 0, age: [0, 2], dishes: [tk("Mildly spicy food"), tk("Empanadas"), tk("Ceviche")] },
};

const lower = (s: string) => s.toLowerCase();
function profileOf(grapes: string[]): Grape | null {
  for (const g of grapes) {
    const p = G[lower(g)] ?? G[lower(g).split("/")[0]];
    if (p) return p;
  }
  return null;
}

const BODY = ["very light-bodied", "light-bodied", "medium-bodied", "full-bodied", "very full-bodied"];

export function kindOf(type: string): "red" | "white" | "rose" | "sparkling" | "sweet" | "fortified" {
  const t = lower(type);
  if (t.includes("port") || t.includes("fortified")) return "fortified";
  if (t.includes("dessert") || t.includes("sweet")) return "sweet";
  if (t.includes("sparkling")) return "sparkling";
  if (t.includes("ros")) return "rose";
  if (t.includes("white")) return "white";
  return "red";
}

export function serving(w: ServeInput, now = new Date().getFullYear()): Serving {
  const kind = kindOf(w.type);
  const grape = profileOf(w.grapes);
  const body = Math.max(0, BODY.indexOf(lower(w.body ?? ""))); // 0-4, 0 when unknown
  const knownBody = w.body ? body : kind === "red" ? 2 : 1;
  const tannin = grape?.tannin ?? (kind === "red" ? (knownBody >= 3 ? 3 : 2) : 0);
  const highAcid = lower(w.acidity ?? "") === "high";
  const strong = (w.abv ?? 0) >= 14.5;
  const age = w.year && w.year > 0 ? now - w.year : null;
  const port = kind === "fortified" && /port/i.test(`${w.type} ${w.name ?? ""} ${w.region ?? ""}`);

  // Temperature
  const temp =
    kind === "sparkling" ? { c: "6–8 °C", tip: tr("Well chilled: 3 hours in the fridge, or 20 minutes in an ice bucket with water.") }
      : kind === "sweet" ? { c: "6–10 °C", tip: tr("Chilled, like a white: 2–3 hours in the fridge.") }
        : kind === "fortified" ? fortifiedTemp(`${w.name ?? ""} ${w.type}`)
          : kind === "rose" ? { c: "8–10 °C", tip: tr("2 hours in the fridge; take it out a few minutes before pouring.") }
            : kind === "white" ? (knownBody >= 3
              ? { c: "10–13 °C", tip: tr("Out of the fridge 15 minutes before pouring: too cold hides its richness.") }
              : { c: "7–10 °C", tip: tr("Straight from the fridge (2–3 hours in it).") })
              : knownBody <= 1 || tannin <= 1
                ? { c: "13–15 °C", tip: tr("Lightly cool: 20 minutes in the fridge before opening.") }
                : { c: "16–18 °C", tip: tr("A little below room temperature: 15 minutes in the fridge on a warm day.") };

  // Glass
  const glass =
    kind === "sparkling" ? tr("Tulip or white-wine glass (keeps the bubbles and lets the aroma out better than a flute)")
      : kind === "sweet" || kind === "fortified" ? tr("Small dessert or port glass; small pours")
        : kind === "red" ? (tannin >= 3 || knownBody >= 3 ? tr("Large Bordeaux glass, filled a third") : tr("Large round Burgundy glass"))
          : knownBody >= 3 ? tr("Wide white-wine glass") : tr("Standard white-wine glass");

  // Decanting
  let decant: string | null = null;
  let decantShort: string | null = null;
  let decantCard: string | null = null;
  if (kind === "red") {
    if (age !== null && age >= 15) { decant = tr("Old bottle: stand it upright the day before, then decant gently off the sediment just before serving. Don't let it breathe long."); decantShort = tr("decant off the sediment"); decantCard = tr("Gently"); }
    else if (tannin >= 3) {
      const young = age !== null && age < 6;
      decant = young ? tr("Decant 1–2 hours before: young and firm, it opens up with air.") : tr("Decant about 1 hour before.");
      decantShort = young ? tr("decant 1–2 h") : tr("decant 1 h");
      decantCard = young ? tr("1–2 h") : tr("1 h");
    }
    else if (tannin === 2 && knownBody >= 3) { decant = tr("30 minutes in a decanter (or open it an hour ahead) helps."); decantShort = tr("decant 30 min"); decantCard = tr("30 min"); }
  } else if (port && age !== null && age >= 10) { decant = tr("Vintage port throws sediment: stand upright for a day, then decant."); decantShort = tr("decant off the sediment"); decantCard = tr("Gently"); }
  else if (kind === "white" && knownBody >= 3 && age !== null && age <= 3) decant = tr("Optional: 15–20 minutes in a decanter opens a young, rich white.");

  // Opening
  const open = kind === "sparkling" ? tr("Hold the cork, turn the bottle (not the cork) and ease it out with a sigh, not a pop. Tilt the glass as you pour.")
    : port ? tr("Old port corks can crumble: use a two-pronged opener or a gentle hand.") : null;

  // When to drink
  const [from, to] = grape?.age ?? (kind === "red" ? (tannin >= 3 ? [3, 12] : [1, 6]) : kind === "sparkling" ? [0, 3] : kind === "fortified" || kind === "sweet" ? [0, 20] : [0, 3]);
  let drink: Serving["drink"];
  if (!w.year) drink = { verdict: "any", text: kind === "sparkling" ? tr("Non-vintage: ready now; best within a year or two of buying.") : tr("No vintage: ready to drink now.") };
  else if (age! < from) drink = { verdict: "wait", text: tr("Young. Best from about {year}; if you open it now, decant it.", { year: w.year + from }) };
  else if (age! <= to - 2) drink = { verdict: "now", text: tr("In its window: good now, and should hold until about {year}.", { year: w.year + to }) };
  else if (age! <= to) drink = { verdict: "soon", text: tr("At its peak: drink in the next year or two (by about {year}).", { year: w.year + to }) };
  else drink = { verdict: "past", text: tr("Older than most of its kind (best by about {year}). It may have faded, or turned wonderfully mellow: open it soon.", { year: w.year + to }) };

  // Food: the grape's classic dishes first, then the X-Wines matches as words.
  // (Grape dishes suit still reds and whites; sparkling, rosé and sweet wines go by their style.)
  const food = [...(grape && (kind === "red" || kind === "white") ? grape.dishes.map((d) => tr(d)) : defaultDishes(kind, knownBody))];
  for (const f of w.food ?? []) if (!food.some((d) => lower(d).includes(lower(tr(f))))) food.push(tr(f));

  // What to avoid
  const avoid: string[] = [];
  if (kind === "red" && tannin >= 2) avoid.push(tr("Delicate or oily fish (salmon, mackerel, sardines): firm tannin makes fish taste metallic."));
  if (kind === "red" && tannin >= 2) avoid.push(tr("Very spicy food: chilli heat makes tannin and alcohol taste harsh."));
  if (strong && !(kind === "red" && tannin >= 2)) avoid.push(tr("Hot, spicy dishes: at {abv}% alcohol, chilli makes it burn.", { abv: w.abv ?? "" }));
  if (kind === "red" || kind === "white" || kind === "rose") avoid.push(tr("Sweet desserts: they make a dry wine taste thin and sour. A dessert wine should be at least as sweet as the dish."));
  if (kind === "white" && knownBody <= 2) avoid.push(tr("Rich red-meat stews and barbecue: they overpower a light white."));
  if (kind === "sparkling") avoid.push(tr("Chocolate and sweet desserts with a dry (brut) sparkling: it turns sharp. Pick a demi-sec for dessert."));
  if (kind === "sweet" || kind === "fortified") avoid.push(tr("Light salads and delicate fish: the wine's sweetness smothers them."));
  if (highAcid && kind !== "sparkling") avoid.push(tr("Creamy, mild dishes can make a high-acid wine feel tart; go for food with some acidity of its own (tomato, citrus, vinaigrette)."));
  if (kind === "red") avoid.push(tr("Artichokes, asparagus and eggs: they clash with most reds."));

  // Leftovers
  const leftovers =
    kind === "sparkling" ? tr("Keeps 1–3 days with a sparkling stopper, in the fridge.")
      : kind === "fortified" ? (port && age !== null && age >= 15 ? tr("Old vintage port: finish within 2–3 days.") : tr("Keeps 2–4 weeks once open (tawny longer), corked, somewhere cool."))
        : kind === "sweet" ? tr("Keeps about a week in the fridge, corked.")
          : kind === "red" ? (tannin >= 2 ? tr("Keeps 3–5 days, corked, in a cool place (or the fridge; warm it up a little before pouring).") : tr("Keeps 2–3 days, corked, in the fridge."))
            : tr("Keeps 3–5 days, corked, in the fridge.");

  return {
    notes: notesOf(kind, w.grapes, tannin, w.body ? body : kind === "fortified" ? 3 : kind === "red" || kind === "sweet" ? 2 : 1, w.acidity ?? "", w.name ?? "", w.type),
    window: w.year ? { from: w.year + from, to: w.year + to } : null, temp, glass, decant, decantShort, decantCard, open, drink, food: food.slice(0, 8), avoid: avoid.slice(0, 5), leftovers };
}

function defaultDishes(kind: ReturnType<typeof kindOf>, body: number): string[] {
  switch (kind) {
    case "red": return body >= 3 ? [tr("Grilled red meat"), tr("Roast lamb"), tr("Hard cheeses"), tr("Mushroom dishes")] : [tr("Roast chicken"), tr("Charcuterie"), tr("Pasta with tomato sauce"), tr("Mushrooms")];
    case "white": return body >= 3 ? [tr("Roast chicken"), tr("Creamy pasta"), tr("Lobster or crab")] : [tr("Seafood"), tr("Salads"), tr("Grilled white fish"), tr("Goat cheese")];
    case "rose": return [tr("Salads"), tr("Grilled fish"), tr("Mediterranean mezze"), tr("Light pasta")];
    case "sparkling": return [tr("Oysters and shellfish"), tr("Fried snacks and tempura"), tr("Aperitif nibbles"), tr("Sushi")];
    case "sweet": return [tr("Fruit tarts"), tr("Blue cheese"), tr("Foie gras or pâté"), tr("Crème brûlée")];
    case "fortified": return [tr("Blue cheese (Stilton)"), tr("Dark chocolate"), tr("Walnuts and dried fruit")];
  }
}

/** How firm a wine's tannins usually are, from its grapes: 0 none (whites) to 3 very firm; null when unknown. */
export function grapeTannin(grapes: string[]): number | null {
  return profileOf(grapes)?.tannin ?? null;
}
