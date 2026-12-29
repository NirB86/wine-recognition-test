// "Ask the sommelier": a few taps (the occasion, the food, your taste if we don't know it yet) give three
// wines to buy. Each is a grape and colour chosen by rules, then the best-known wine of that kind, from
// your country when it makes one:
//  - "Made for you": what goes with the food and the moment, weighted by what you rate highly.
//  - "The sommelier insists": the x factor. A pairing sommeliers swear by for this food or moment, that
//    you haven't tried yet, with the reason in their words.
//  - "The classic": the textbook pairing, whatever your taste.
// No internet or AI: the rules are here and in lib/pairing.ts.
import { DISHES, pairScore, type DishKind } from "./pairing";
import { fitOf, type Rated } from "./match";
import { tk } from "./i18n";

export type Occasion = "dinner" | "party" | "date" | "gift" | "outdoors" | "relax" | "celebrate";
export type Taste = "light" | "fruity" | "bold" | "crisp" | "sweet" | "bubbles";

export const OCCASIONS: { v: Occasion; label: string }[] = [
  { v: "dinner", label: tk("Dinner at home") },
  { v: "date", label: tk("A date") },
  { v: "party", label: tk("A party with friends") },
  { v: "outdoors", label: tk("Barbecue, picnic or beach") },
  { v: "celebrate", label: tk("Something to celebrate") },
  { v: "gift", label: tk("A gift") },
  { v: "relax", label: tk("Just relaxing") },
];

/** The food question: dish kinds from lib/pairing.ts, plus "nothing". */
export const FOODS: { v: string; label: string }[] = [
  { v: "none", label: tk("Nothing, or just snacks") },
  { v: "steak", label: tk("Red meat") },
  { v: "chicken", label: tk("Chicken") },
  { v: "whitefish", label: tk("Fish") },
  { v: "seafood", label: tk("Seafood and sushi") },
  { v: "spicy", label: tk("Spicy food") },
  { v: "tomato", label: tk("Pizza or pasta") },
  { v: "shawarma", label: tk("Middle Eastern food") },
  { v: "veg", label: tk("Salads and vegetables") },
  { v: "cheese", label: tk("Cheese") },
  { v: "chocolate", label: tk("Dessert") },
];

export const TASTES: { v: Taste; label: string }[] = [
  { v: "light", label: tk("Light and fresh") },
  { v: "fruity", label: tk("Smooth and fruity") },
  { v: "bold", label: tk("Bold and rich") },
  { v: "crisp", label: tk("Crisp and zesty") },
  { v: "sweet", label: tk("A little sweet") },
  { v: "bubbles", label: tk("Bubbles") },
];

/** A kind of wine the sommelier can name. grape: the list's own spelling (lib/search.worker.ts finds by it). */
interface Kind { id: string; grape?: string; type: string; name: string; body: number; tannin: number; acid: number; fruit: number; sweet: number }
const K = (id: string, type: string, name: string, grape: string | undefined, body: number, tannin: number, acid: number, fruit: number, sweet = 0): Kind =>
  ({ id, grape, type, name, body, tannin, acid, fruit, sweet });
export const KINDS: Kind[] = [
  K("cab", "Red", "Cabernet Sauvignon", "Cabernet Sauvignon", 3, 3, 2, 2),
  K("syrah", "Red", "Syrah", "Syrah/Shiraz", 3, 2, 2, 2),
  K("malbec", "Red", "Malbec", "Malbec", 3, 2, 1, 3),
  K("merlot", "Red", "Merlot", "Merlot", 2, 1, 1, 3),
  K("pinot", "Red", "Pinot Noir", "Pinot Noir", 1, 1, 3, 2),
  K("tempranillo", "Red", "Tempranillo", "Tempranillo", 2, 2, 2, 2),
  K("sangiovese", "Red", "Sangiovese", "Sangiovese", 2, 2, 3, 2),
  K("grenache", "Red", "Grenache", "Grenache", 2, 1, 1, 3),
  K("nebbiolo", "Red", "Nebbiolo", "Nebbiolo", 2, 3, 3, 1),
  K("zinfandel", "Red", "Zinfandel", "Zinfandel", 3, 1, 1, 3),
  K("gamay", "Red", "Gamay", "Gamay Noir", 1, 0, 3, 3),
  K("cabfranc", "Red", "Cabernet Franc", "Cabernet Franc", 2, 2, 2, 2),
  K("carignan", "Red", "Carignan", "Carignan/Cariñena", 2, 2, 2, 2),
  K("tannat", "Red", "Tannat", "Tannat", 3, 3, 2, 1),
  K("barbera", "Red", "Barbera", "Barbera", 1, 1, 3, 3),
  K("nerodavola", "Red", "Nero d'Avola", "Nero d'Avola", 2, 2, 2, 3),
  K("touriga", "Red", "Touriga Nacional", "Touriga Nacional", 3, 2, 2, 2),
  K("sauvblanc", "White", "Sauvignon Blanc", "Sauvignon Blanc", 1, 0, 3, 2),
  K("chardonnay", "White", "Chardonnay", "Chardonnay", 2, 0, 1, 2),
  K("riesling", "White", "Riesling", "Riesling", 1, 0, 3, 3, 1),
  K("pinotgrigio", "White", "Pinot Grigio", "Pinot Grigio", 1, 0, 2, 1),
  K("gewurz", "White", "Gewürztraminer", "Gewürztraminer", 2, 0, 1, 3, 1),
  K("chenin", "White", "Chenin Blanc", "Chenin Blanc", 2, 0, 3, 2),
  K("albarino", "White", "Albariño", "Albariño", 1, 0, 3, 2),
  K("assyrtiko", "White", "Assyrtiko", "Assyrtiko", 2, 0, 3, 1),
  K("gruner", "White", "Grüner Veltliner", "Grüner Veltliner", 1, 0, 3, 1),
  K("viognier", "White", "Viognier", "Viognier", 2, 0, 1, 3),
  K("rose", "Rosé", "Rosé", undefined, 1, 0, 2, 3),
  K("sparkling", "Sparkling", "Sparkling wine", undefined, 1, 0, 3, 2),
  K("prosecco", "Sparkling", "Prosecco", "Glera/Prosecco", 1, 0, 2, 3, 1),
  K("moscato", "Dessert", "Moscato", "Muscat/Moscato", 0, 0, 2, 3, 3),
  K("port", "Dessert/Port", "Port", "Touriga Nacional", 3, 2, 1, 3, 3), // the grape finds port among sweet wines
];
const byId = new Map(KINDS.map((k) => [k.id, k]));

// The moment: a bonus or a penalty for each kind.
const MOMENT: Record<Occasion, (k: Kind) => number> = {
  dinner: () => 0,
  relax: () => 0,
  party: (k) => (k.type === "Sparkling" ? 1.5 : k.type === "Rosé" ? 1.2 : ["grenache", "gamay", "malbec", "merlot", "pinotgrigio", "sauvblanc"].includes(k.id) ? 0.8 : 0) - (k.tannin >= 3 ? 0.8 : 0) - (k.sweet >= 3 ? 1 : 0),
  date: (k) => (k.id === "pinot" ? 1.5 : k.type === "Sparkling" ? 1.2 : k.type === "Rosé" ? 0.8 : ["nebbiolo", "chardonnay"].includes(k.id) ? 0.6 : 0) - (k.tannin >= 3 ? 0.4 : 0),
  gift: (k) => (["cab", "nebbiolo", "pinot", "chardonnay", "sparkling"].includes(k.id) ? 1.2 : ["syrah", "tempranillo", "sangiovese"].includes(k.id) ? 0.6 : 0) - (k.type === "Rosé" ? 0.8 : 0),
  outdoors: (k) => (k.type === "Rosé" ? 1.5 : ["sauvblanc", "albarino", "gamay", "prosecco", "pinotgrigio"].includes(k.id) ? 1.2 : 0) - (k.tannin >= 3 ? 1.2 : 0) - (k.sweet >= 3 ? 1 : 0),
  celebrate: (k) => (k.type === "Sparkling" ? 3 : 0),
};

// Your taste when you haven't rated wines: how near each kind is to the words you picked.
const TASTE: Record<Taste, (k: Kind) => number> = {
  light: (k) => (2 - k.body) * 0.6 + (k.tannin <= 1 ? 0.4 : -0.4),
  fruity: (k) => (k.fruit - 1.5) * 0.7 + (k.tannin <= 1 ? 0.3 : 0),
  bold: (k) => (k.body - 1.5) * 0.6 + (k.tannin - 1) * 0.4,
  crisp: (k) => (k.acid - 1.5) * 0.6 + (k.type === "White" || k.type === "Sparkling" ? 0.5 : -0.3),
  sweet: (k) => (k.sweet - 0.5) * 0.8,
  bubbles: (k) => (k.type === "Sparkling" ? 2 : 0),
};

// The x factor: what a sommelier would push you to try, by food and then by moment. First one you
// haven't tried wins.
const INSISTS: Record<string, { id: string; why: string }[]> = {
  steak: [
    { id: "tannat", why: tk("Uruguay's secret, even firmer than Cabernet. Its grip was made for the grill: the fat of the meat softens it in your mouth.") },
    { id: "nebbiolo", why: tk("Pale in the glass, powerful in the mouth: roses, tar and tannin that cut through a juicy steak.") },
    { id: "touriga", why: tk("Portugal's best red grape, dark and floral. Few people know it, everyone remembers it.") },
  ],
  chicken: [
    { id: "gamay", why: tk("Serve this red a little chilled: light, juicy and bright, it won't overpower the chicken.") },
    { id: "chenin", why: tk("Honey and apple with real freshness. Roast chicken and Chenin is a bistro classic.") },
    { id: "viognier", why: tk("Peach and blossom with a round, soft body: lovely with herbs and lemon.") },
  ],
  whitefish: [
    { id: "assyrtiko", why: tk("From volcanic Santorini: lemon, salt and stone. Like a squeeze of lemon over the fish.") },
    { id: "albarino", why: tk("Grown by the Atlantic in Galicia: a salty, sea-breeze freshness that loves fish.") },
    { id: "gruner", why: tk("Austria's crisp white with a twist of white pepper. It goes where other wines struggle.") },
  ],
  seafood: [
    { id: "albarino", why: tk("Grown by the Atlantic in Galicia: a salty, sea-breeze freshness made for shellfish.") },
    { id: "sparkling", why: tk("Bubbles with sushi and seafood: the fizz cleans your palate after every bite.") },
    { id: "riesling", why: tk("Dry Riesling with sushi: its sharp citrus meets soy and ginger head on.") },
  ],
  spicy: [
    { id: "riesling", why: tk("Trust me: a touch of sweetness cools the chilli, and the acidity resets your mouth. A strong red would make the heat burn.") },
    { id: "gewurz", why: tk("Lychee and rose petals: made for spices, curry and ginger.") },
    { id: "rose", why: tk("A cold, fruity rosé tames the heat better than any red.") },
  ],
  tomato: [
    { id: "barbera", why: tk("Bright acidity to match the tomato, soft tannin, lots of cherry: what Italians drink with pizza.") },
    { id: "sangiovese", why: tk("Chianti's grape. Tomato needs a wine as fresh as itself, and Sangiovese is.") },
    { id: "nerodavola", why: tk("Sicily in a glass: ripe plum and spice, perfect with a rich tomato sauce.") },
  ],
  shawarma: [
    { id: "carignan", why: tk("Old vines in the Mediterranean sun: spicy and juicy, it matches cumin and grilled meat.") },
    { id: "grenache", why: tk("Ripe and spicy, low in tannin: made for warm Middle Eastern spices.") },
    { id: "rose", why: tk("A full, dry rosé with shawarma and salads: refreshing and it fits everything on the table.") },
  ],
  veg: [
    { id: "gruner", why: tk("Austria's crisp white with a twist of white pepper. It loves the vegetables other wines hate.") },
    { id: "assyrtiko", why: tk("Lemon, salt and stone from Santorini: like dressing for the salad.") },
    { id: "rose", why: tk("Dry rosé and mezze: the Mediterranean's own pairing.") },
  ],
  cheese: [
    { id: "port", why: tk("Port with cheese, especially blue: sweet and salty, one of the great matches.") },
    { id: "chenin", why: tk("Most cheeses are happier with white than with red. Chenin's honey and freshness suit them all.") },
    { id: "riesling", why: tk("Fresh and fruity, it cuts through rich cheese without fighting it.") },
  ],
  chocolate: [
    { id: "port", why: tk("The rule is: the wine sweeter than the dessert. Port and dark chocolate never fail.") },
    { id: "moscato", why: tk("Light, sweet and gently fizzy, it makes any fruit dessert sing.") },
  ],
  none: [
    { id: "sparkling", why: tk("Bubbles and salty snacks: chips, popcorn, nuts. Trust me, it's one of the best matches there is.") },
    { id: "gamay", why: tk("Serve this red a little chilled: light, juicy, you'll finish the bottle without noticing.") },
    { id: "albarino", why: tk("A glass by itself: salty, fresh and full of citrus.") },
  ],
  date: [{ id: "pinot", why: tk("Silky, aromatic, never heavy: the most romantic red there is.") }, { id: "nebbiolo", why: tk("Roses and tar: a wine to talk about all evening.") }],
  party: [{ id: "prosecco", why: tk("Everyone smiles when the cork pops. Easy, fruity and light.") }, { id: "gamay", why: tk("A red to drink a little chilled: light, juicy and loved by everyone.") }],
  celebrate: [{ id: "sparkling", why: tk("Real celebrations deserve bubbles made like Champagne: fine, long and toasty.") }],
  gift: [{ id: "nebbiolo", why: tk("Barolo and Barbaresco, \"the king of wines\": a gift that says you know wine.") }, { id: "cab", why: tk("A well-known Cabernet is a safe and impressive gift: it can age for years.") }],
  outdoors: [{ id: "rose", why: tk("Very cold rosé in the sun: nothing beats it.") }, { id: "gamay", why: tk("Put this red in the cooler: light and juicy, made for the outdoors.") }],
  relax: [{ id: "cabfranc", why: tk("Fragrant, a little herbal, never heavy: a red for a quiet evening.") }, { id: "chenin", why: tk("Honey and apple with real freshness: a white to sip slowly.") }],
};

export interface Answers { occasion: Occasion; food: string; taste?: Taste; season?: Season }

// The season where you are, from the date: fresher wines in the heat, fuller ones in the cold.
export type Season = "summer" | "winter" | "";
const SOUTH = new Set(["Australia", "New Zealand", "Chile", "Argentina", "South Africa", "Uruguay", "Brazil", "Peru", "Bolivia", "Paraguay"]);
// Long, hot summers (May to October) and short mild winters
const HOT = new Set(["Israel", "Cyprus", "United Arab Emirates", "Egypt", "Lebanon", "Jordan", "Greece", "Malta", "Morocco", "Tunisia"]);
// Hot all year
const TROPICS = new Set(["Singapore", "Thailand", "Philippines", "Vietnam", "India", "Nigeria", "Kenya", "Costa Rica", "Panama", "Colombia"]);
export function seasonOf(country: string, date = new Date()): Season {
  if (!country) return "";
  if (TROPICS.has(country)) return "summer";
  let m = date.getMonth() + 1; // 1-12
  if (SOUTH.has(country)) m = ((m + 5) % 12) + 1; // six months on
  if (HOT.has(country)) return m >= 5 && m <= 10 ? "summer" : m === 12 || m <= 2 ? "winter" : "";
  return m >= 6 && m <= 8 ? "summer" : m === 12 || m <= 2 ? "winter" : "";
}
const SEASON: Record<Season, (k: Kind) => number> = {
  "": () => 0,
  summer: (k) => (k.type === "Rosé" || k.type === "White" || k.type === "Sparkling" ? 0.6 : 0) + (k.type === "Red" && k.body <= 1 ? 0.4 : 0)
    - (k.type === "Red" && k.body >= 3 ? 0.6 : 0) - (k.sweet >= 3 && k.body >= 3 ? 0.6 : 0),
  winter: (k) => (k.type === "Red" && k.body >= 2 ? 0.5 : 0) + (k.id === "port" ? 0.4 : 0) - (k.type === "Rosé" ? 0.5 : 0),
};
export const seasonBonus = (k: Kind, season: Season = "") => SEASON[season](k);
export interface Pick { role: "you" | "insists" | "classic"; kind: Kind; why: string }

const dishOf = (food: string): DishKind[] => {
  const d = DISHES.find((x) => x.id === food);
  return d ? [d] : [];
};

/** How well a kind goes with the food: 0-3 (snacks or no food: 1.5, most wines do). */
export function foodScore(k: Kind, food: string): number {
  const kinds = dishOf(food);
  if (!kinds.length) return k.sweet >= 3 ? 0.5 : 1.5;
  return pairScore({ type: k.type, grapes: k.grape ? [k.grape] : [], name: k.name }, kinds).score;
}

/** How much you'll like it, -1.5..1.5: from your stars (and quiz), else the taste you picked. */
export function tasteScore(k: Kind, rated: Rated[], taste?: Taste): number {
  const fit = fitOf({ type: k.type, grapes: k.grape ? [k.grape] : [] }, rated);
  if (fit) return (fit.stars - 3.5) * 1.2;
  return taste ? TASTE[taste](k) : 0;
}

/** Grapes and colours you have rated: the x factor is something you haven't. */
export function triedKinds(rated: Rated[]): Set<string> {
  const out = new Set<string>();
  for (const r of rated) {
    if (r.quiz) continue;
    for (const k of KINDS) {
      if (k.grape && r.grapes.some((g) => g.toLowerCase().includes(k.grape!.split("/")[0].toLowerCase()))) out.add(k.id);
      if (!k.grape && r.type === k.type) out.add(k.id);
    }
  }
  return out;
}

/** The three picks, best first in each role, with what to try next if a role finds no wine. */
export function recommend(a: Answers, rated: Rated[]): { you: Kind[]; insists: { kind: Kind; why: string }[]; classic: Kind[] } {
  const moment = MOMENT[a.occasion];
  const scored = KINDS.map((k) => {
    const food = foodScore(k, a.food);
    return { k, food, total: food * 1.4 + tasteScore(k, rated, a.taste) * (a.occasion === "relax" ? 2.5 : 1.8) + moment(k) + seasonBonus(k, a.season) };
  }).filter((x) => x.food >= 1); // never a clash with the food
  const you = [...scored].sort((x, y) => y.total - x.total).map((x) => x.k);
  const classic = [...scored].sort((x, y) => y.food + moment(y.k) * 0.5 - (x.food + moment(x.k) * 0.5)).map((x) => x.k);
  const tried = triedKinds(rated);
  const ok = new Set(scored.map((x) => x.k.id));
  // with food, the food's pairing first; without, the moment's (a gift, a date) first
  const byFood = INSISTS[a.food] ?? [], byMoment = INSISTS[a.occasion] ?? [];
  const lines = (a.food === "none" ? [...byMoment, ...byFood] : [...byFood, ...byMoment]).filter((x) => ok.has(x.id) || a.food === "none");
  // not tried first, then the rest; not the "for you" first choice
  const insists = [...lines.filter((x) => !tried.has(x.id)), ...lines.filter((x) => tried.has(x.id))]
    .filter((x) => x.id !== you[0]?.id).map((x) => ({ kind: byId.get(x.id)!, why: x.why }));
  return { you, insists, classic };
}

/** Why "Made for you": the strongest reasons, in plain words (keys for tr). */
export function youWhy(k: Kind, a: Answers, rated: Rated[]): string[] {
  const fit = fitOf({ type: k.type, grapes: k.grape ? [k.grape] : [] }, rated);
  const food = foodScore(k, a.food);
  const out = [
    a.food !== "none" && food >= 2.6 ? tk("A great match for the food.") : a.food !== "none" && food >= 1.8 ? tk("Goes well with the food.") : "",
    fit && fit.stars >= 3.8 ? tk("Close to the wines you rate highly.") : a.taste && TASTE[a.taste](k) > 0.5 ? tk("The style you like.") : "",
    MOMENT[a.occasion](k) >= 1 ? tk("Right for the moment.") : "",
    seasonBonus(k, a.season) >= 0.4 ? (a.season === "summer" ? tk("Fresh for the warm weather.") : tk("Warming for the cold season.")) : "",
  ].filter(Boolean);
  return out.length ? out : [tk("A safe choice for the moment.")];
}

/** The kind a wine is, for the rules: by its main grape, else its colour. */
export function kindOfWine(w: { type: string; grapes?: string[] }): Kind | null {
  const g = (w.grapes?.[0] ?? "").toLowerCase();
  const byGrape = g && KINDS.find((k) => k.grape && k.type === w.type && g.includes(k.grape.split("/")[0].toLowerCase()));
  return byGrape || KINDS.find((k) => !k.grape && k.type === w.type) || (w.type === "Red" || w.type === "White" ? KINDS.find((k) => k.type === w.type && k.body === 2) ?? null : null);
}

/** A bottle you own that fits the moment: how well, 0 when it doesn't. */
export function cellarScore(w: { type: string; grapes?: string[]; name?: string; region?: string }, a: Answers): number {
  const kinds = DISHES.filter((d) => d.id === a.food);
  const food = kinds.length ? pairScore({ type: w.type, grapes: w.grapes ?? [], name: w.name, region: w.region }, kinds).score : 1.5;
  if (kinds.length && food < 1.8) return 0; // a cellar bottle is offered only when it really goes with the food
  const k = kindOfWine(w);
  const extra = k ? MOMENT[a.occasion](k) + seasonBonus(k, a.season) : 0;
  if (a.food === "none" && extra < 0.8) return 0; // no food: it must suit the moment itself
  return food + extra;
}
