// How to serve a wine: temperature, glass, decanting, when to drink, food, what to avoid, leftovers.
// Worked out on the phone from what the wine list knows (style, grapes, body, acidity, alcohol, the
// X-Wines food matches and the vintage), with common sommelier rules for each grape. No Claude needed.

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
  glass: string;
  decant: string | null;
  /** Decanting in two or three words, for one-line summaries. */
  decantShort: string | null;
  open: string | null;
  drink: { verdict: "now" | "wait" | "soon" | "past" | "any"; text: string };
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
  "cabernet sauvignon": { tannin: 3, age: [3, 15], dishes: ["Grilled ribeye or steak", "Roast lamb with rosemary", "Hard aged cheese such as cheddar or Manchego", "Mushroom and beef pie"] },
  merlot: { tannin: 2, age: [2, 10], dishes: ["Roast chicken or duck", "Mushroom risotto", "Lasagne or meaty pasta", "Pork tenderloin"] },
  "pinot noir": { tannin: 1, age: [2, 10], dishes: ["Roast duck or chicken", "Salmon or tuna steak", "Mushroom dishes", "Soft cheeses like Brie"] },
  "syrah/shiraz": { tannin: 3, age: [3, 12], dishes: ["Barbecue and grilled sausages", "Lamb with spices", "Beef stew", "Smoked meats"] },
  malbec: { tannin: 2, age: [2, 10], dishes: ["Grilled steak (asado)", "Burgers", "Empanadas", "Chimichurri dishes"] },
  tempranillo: { tannin: 2, age: [3, 15], dishes: ["Roast lamb", "Chorizo and Iberian ham", "Paella with meat", "Manchego"] },
  sangiovese: { tannin: 2, age: [3, 12], dishes: ["Pizza and tomato pasta", "Bistecca or grilled steak", "Pecorino and Parmesan", "Wild boar ragù"] },
  nebbiolo: { tannin: 3, age: [6, 25], dishes: ["Truffle or mushroom risotto", "Braised beef", "Game", "Aged Parmesan"] },
  grenache: { tannin: 1, age: [2, 10], dishes: ["Roast lamb with herbs", "Ratatouille", "Grilled vegetables", "Charcuterie"] },
  "garnacha": { tannin: 1, age: [2, 10], dishes: ["Roast lamb with herbs", "Grilled vegetables", "Charcuterie"] },
  zinfandel: { tannin: 2, age: [2, 8], dishes: ["Barbecue ribs", "Burgers", "Pulled pork", "Pizza"] },
  primitivo: { tannin: 2, age: [2, 8], dishes: ["Barbecue ribs", "Pizza", "Meatballs in tomato sauce"] },
  "cabernet franc": { tannin: 2, age: [2, 10], dishes: ["Roast pork", "Herb-crusted lamb", "Goat cheese", "Grilled vegetables"] },
  carmenere: { tannin: 2, age: [2, 8], dishes: ["Grilled meats", "Chilli con carne (mild)", "Roasted peppers"] },
  "carménère": { tannin: 2, age: [2, 8], dishes: ["Grilled meats", "Chilli con carne (mild)", "Roasted peppers"] },
  tannat: { tannin: 3, age: [4, 15], dishes: ["Grilled beef", "Cassoulet", "Hard cheeses"] },
  "touriga nacional": { tannin: 3, age: [4, 15], dishes: ["Roast lamb or goat", "Beef stew", "Hard cheeses"] },
  "montepulciano": { tannin: 2, age: [2, 8], dishes: ["Pizza", "Pasta with meat sauce", "Grilled lamb"] },
  barbera: { tannin: 1, age: [1, 6], dishes: ["Pizza and tomato pasta", "Salami", "Mushroom dishes"] },
  "corvina": { tannin: 2, age: [3, 15], dishes: ["Braised beef", "Game", "Aged cheeses"] },
  gamay: { tannin: 1, age: [1, 4], dishes: ["Charcuterie", "Roast chicken", "Salmon", "Picnic food"] },
  pinotage: { tannin: 2, age: [2, 8], dishes: ["Barbecue (braai)", "Smoked meats", "Game sausages"] },
  "petit verdot": { tannin: 3, age: [4, 15], dishes: ["Grilled steak", "Lamb", "Hard cheeses"] },
  mourvedre: { tannin: 3, age: [4, 15], dishes: ["Lamb stew", "Game", "Grilled meats"] },
  "mourvèdre": { tannin: 3, age: [4, 15], dishes: ["Lamb stew", "Game", "Grilled meats"] },
  "ancellotta": { tannin: 2, age: [1, 5], dishes: ["Pasta with meat sauce", "Pizza"] },

  chardonnay: { tannin: 0, age: [1, 6], dishes: ["Roast chicken", "Lobster or crab with butter", "Creamy pasta", "Salmon"] },
  "sauvignon blanc": { tannin: 0, age: [0, 3], dishes: ["Goat cheese salad", "Asparagus", "Seafood and oysters", "Thai salads with herbs"] },
  riesling: { tannin: 0, age: [1, 15], dishes: ["Thai or Indian food, gently spiced", "Pork with apple", "Smoked fish", "Sushi"] },
  "pinot grigio": { tannin: 0, age: [0, 3], dishes: ["Light fish", "Salads", "Seafood pasta", "Antipasti"] },
  "pinot gris": { tannin: 0, age: [1, 5], dishes: ["Pork", "Mushroom dishes", "Mildly spiced Asian food"] },
  "chenin blanc": { tannin: 0, age: [1, 10], dishes: ["Pork belly", "Chicken in cream sauce", "Thai curry (mild)", "Goat cheese"] },
  viognier: { tannin: 0, age: [0, 4], dishes: ["Apricot-glazed chicken", "Mild curry", "Lobster"] },
  "gewürztraminer": { tannin: 0, age: [1, 6], dishes: ["Spiced Asian dishes", "Munster cheese", "Moroccan tagine"] },
  gewurztraminer: { tannin: 0, age: [1, 6], dishes: ["Spiced Asian dishes", "Munster cheese", "Moroccan tagine"] },
  albariño: { tannin: 0, age: [0, 3], dishes: ["Grilled octopus", "Shellfish", "Ceviche", "White fish"] },
  albarino: { tannin: 0, age: [0, 3], dishes: ["Grilled octopus", "Shellfish", "Ceviche"] },
  "grüner veltliner": { tannin: 0, age: [0, 5], dishes: ["Schnitzel", "Asparagus and green vegetables", "Sushi"] },
  semillon: { tannin: 0, age: [2, 12], dishes: ["White fish with butter sauce", "Roast chicken", "Seafood"] },
  "sémillon": { tannin: 0, age: [2, 12], dishes: ["White fish with butter sauce", "Roast chicken", "Seafood"] },
  verdejo: { tannin: 0, age: [0, 3], dishes: ["Tapas", "White fish", "Salads"] },
  vermentino: { tannin: 0, age: [0, 3], dishes: ["Pesto pasta", "Grilled fish", "Seafood"] },
  "muscat/moscato": { tannin: 0, age: [0, 3], dishes: ["Fruit desserts", "Fresh fruit", "Light cakes"] },
  "muscat/moscato bianco": { tannin: 0, age: [0, 3], dishes: ["Fruit desserts", "Fresh fruit", "Light cakes"] },
  "arinto de bucelas": { tannin: 0, age: [0, 4], dishes: ["Grilled sardines", "Seafood", "Salads"] },
  loureiro: { tannin: 0, age: [0, 2], dishes: ["Shellfish", "Light fish", "Salads"] },
  torrontés: { tannin: 0, age: [0, 2], dishes: ["Mildly spicy food", "Empanadas", "Ceviche"] },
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
    kind === "sparkling" ? { c: "6–8 °C", tip: "Well chilled: 3 hours in the fridge, or 20 minutes in an ice bucket with water." }
      : kind === "sweet" ? { c: "6–10 °C", tip: "Chilled, like a white: 2–3 hours in the fridge." }
        : kind === "fortified" ? { c: port ? "16–18 °C" : "12–16 °C", tip: port ? "Just below room temperature." : "Lightly cool." }
          : kind === "rose" ? { c: "8–10 °C", tip: "2 hours in the fridge; take it out a few minutes before pouring." }
            : kind === "white" ? (knownBody >= 3
              ? { c: "10–13 °C", tip: "Out of the fridge 15 minutes before pouring: too cold hides its richness." }
              : { c: "7–10 °C", tip: "Straight from the fridge (2–3 hours in it)." })
              : knownBody <= 1 || tannin <= 1
                ? { c: "13–15 °C", tip: "Lightly cool: 20 minutes in the fridge before opening." }
                : { c: "16–18 °C", tip: "A little below room temperature: 15 minutes in the fridge on a warm day." };

  // Glass
  const glass =
    kind === "sparkling" ? "Tulip or white-wine glass (keeps the bubbles and lets the aroma out better than a flute)"
      : kind === "sweet" || kind === "fortified" ? "Small dessert or port glass; small pours"
        : kind === "red" ? (tannin >= 3 || knownBody >= 3 ? "Large Bordeaux glass, filled a third" : "Large round Burgundy glass")
          : knownBody >= 3 ? "Wide white-wine glass" : "Standard white-wine glass";

  // Decanting
  let decant: string | null = null;
  let decantShort: string | null = null;
  if (kind === "red") {
    if (age !== null && age >= 15) { decant = "Old bottle: stand it upright the day before, then decant gently off the sediment just before serving. Don't let it breathe long."; decantShort = "decant off the sediment"; }
    else if (tannin >= 3) {
      const young = age !== null && age < 6;
      decant = young ? "Decant 1–2 hours before: young and firm, it opens up with air." : "Decant about 1 hour before.";
      decantShort = young ? "decant 1–2 h" : "decant 1 h";
    }
    else if (tannin === 2 && knownBody >= 3) { decant = "30 minutes in a decanter (or open it an hour ahead) helps."; decantShort = "decant 30 min"; }
  } else if (port && age !== null && age >= 10) { decant = "Vintage port throws sediment: stand upright for a day, then decant."; decantShort = "decant off the sediment"; }
  else if (kind === "white" && knownBody >= 3 && age !== null && age <= 3) decant = "Optional: 15–20 minutes in a decanter opens a young, rich white.";

  // Opening
  const open = kind === "sparkling" ? "Hold the cork, turn the bottle (not the cork) and ease it out with a sigh, not a pop. Tilt the glass as you pour."
    : port ? "Old port corks can crumble: use a two-pronged opener or a gentle hand." : null;

  // When to drink
  const [from, to] = grape?.age ?? (kind === "red" ? (tannin >= 3 ? [3, 12] : [1, 6]) : kind === "sparkling" ? [0, 3] : kind === "fortified" || kind === "sweet" ? [0, 20] : [0, 3]);
  let drink: Serving["drink"];
  if (!w.year) drink = { verdict: "any", text: kind === "sparkling" ? "Non-vintage: ready now; best within a year or two of buying." : "No vintage: ready to drink now." };
  else if (age! < from) drink = { verdict: "wait", text: `Young. Best from about ${w.year + from}; if you open it now, decant it.` };
  else if (age! <= to - 2) drink = { verdict: "now", text: `In its window: good now, and should hold until about ${w.year + to}.` };
  else if (age! <= to) drink = { verdict: "soon", text: `At its peak: drink in the next year or two (by about ${w.year + to}).` };
  else drink = { verdict: "past", text: `Older than most of its kind (best by about ${w.year + to}). It may have faded, or turned wonderfully mellow: open it soon.` };

  // Food: the grape's classic dishes first, then the X-Wines matches as words.
  // (Grape dishes suit still reds and whites; sparkling, rosé and sweet wines go by their style.)
  const food = [...(grape && (kind === "red" || kind === "white") ? grape.dishes : defaultDishes(kind, knownBody))];
  for (const f of w.food ?? []) if (!food.some((d) => lower(d).includes(lower(f)))) food.push(f);

  // What to avoid
  const avoid: string[] = [];
  if (kind === "red" && tannin >= 2) avoid.push("Delicate or oily fish (salmon, mackerel, sardines): firm tannin makes fish taste metallic.");
  if (kind === "red" && tannin >= 2) avoid.push("Very spicy food: chilli heat makes tannin and alcohol taste harsh.");
  if (strong && !avoid.some((a) => a.startsWith("Very spicy"))) avoid.push(`Hot, spicy dishes: at ${w.abv}% alcohol, chilli makes it burn.`);
  if (kind === "red" || kind === "white" || kind === "rose") avoid.push("Sweet desserts: they make a dry wine taste thin and sour. A dessert wine should be at least as sweet as the dish.");
  if (kind === "white" && knownBody <= 2) avoid.push("Rich red-meat stews and barbecue: they overpower a light white.");
  if (kind === "sparkling") avoid.push("Chocolate and sweet desserts with a dry (brut) sparkling: it turns sharp. Pick a demi-sec for dessert.");
  if (kind === "sweet" || kind === "fortified") avoid.push("Light salads and delicate fish: the wine's sweetness smothers them.");
  if (highAcid && kind !== "sparkling") avoid.push("Creamy, mild dishes can make a high-acid wine feel tart; go for food with some acidity of its own (tomato, citrus, vinaigrette).");
  if (kind === "red") avoid.push("Artichokes, asparagus and eggs: they clash with most reds.");

  // Leftovers
  const leftovers =
    kind === "sparkling" ? "Keeps 1–3 days with a sparkling stopper, in the fridge."
      : kind === "fortified" ? (port && age !== null && age >= 15 ? "Old vintage port: finish within 2–3 days." : "Keeps 2–4 weeks once open (tawny longer), corked, somewhere cool.")
        : kind === "sweet" ? "Keeps about a week in the fridge, corked."
          : kind === "red" ? (tannin >= 2 ? "Keeps 3–5 days, corked, in a cool place (or the fridge; warm it up a little before pouring)." : "Keeps 2–3 days, corked, in the fridge.")
            : "Keeps 3–5 days, corked, in the fridge.";

  return { temp, glass, decant, decantShort, open, drink, food: food.slice(0, 8), avoid: avoid.slice(0, 5), leftovers };
}

function defaultDishes(kind: ReturnType<typeof kindOf>, body: number): string[] {
  switch (kind) {
    case "red": return body >= 3 ? ["Grilled red meat", "Roast lamb", "Hard cheeses", "Mushroom dishes"] : ["Roast chicken", "Charcuterie", "Pasta with tomato sauce", "Mushrooms"];
    case "white": return body >= 3 ? ["Roast chicken", "Creamy pasta", "Lobster or crab"] : ["Seafood", "Salads", "Grilled white fish", "Goat cheese"];
    case "rose": return ["Salads", "Grilled fish", "Mediterranean mezze", "Light pasta"];
    case "sparkling": return ["Oysters and shellfish", "Fried snacks and tempura", "Aperitif nibbles", "Sushi"];
    case "sweet": return ["Fruit tarts", "Blue cheese", "Foie gras or pâté", "Crème brûlée"];
    case "fortified": return ["Blue cheese (Stilton)", "Dark chocolate", "Walnuts and dried fruit"];
  }
}

/** How firm a wine's tannins usually are, from its grapes: 0 none (whites) to 3 very firm; null when unknown. */
export function grapeTannin(grapes: string[]): number | null {
  return profileOf(grapes)?.tannin ?? null;
}
