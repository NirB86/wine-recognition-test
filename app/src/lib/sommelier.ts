// "Ask the sommelier": a few taps (the occasion, the food, your taste if we don't know it yet) give three
// wines to buy. Each is a grape and colour chosen by rules, then the best-known wine of that kind, from
// your country when it makes one:
//  - "Made for you": what goes with the food and the moment, weighted by what you rate highly.
//  - "The sommelier insists": the x factor. A pairing sommeliers swear by for this food or moment, that
//    you haven't tried yet, with the reason in their words.
//  - "The classic": the textbook pairing, whatever your taste.
// No internet or AI: the rules are here and in lib/pairing.ts.
import { DISHES, dishKinds, pairScore, type DishKind, type Pairing } from "./pairing";
import { fitOf, type Rated } from "./match";
import { tk } from "./i18n";

export type Occasion = "dinner" | "party" | "date" | "gift" | "outdoors" | "relax" | "celebrate";
export type Taste = "light" | "fruity" | "bold" | "crisp" | "sweet" | "bubbles" | "any"; // any: "Not sure", no taste assumed

export const OCCASIONS: { v: Occasion; label: string }[] = [
  { v: "dinner", label: tk("Dinner at home") },
  { v: "date", label: tk("A date") },
  { v: "party", label: tk("A party with friends") },
  { v: "outdoors", label: tk("Barbecue, picnic or beach") },
  { v: "celebrate", label: tk("Something to celebrate") },
  { v: "gift", label: tk("A gift") },
  { v: "relax", label: tk("Nothing special") },
];

/** The food question: dish kinds from lib/pairing.ts, plus "nothing". */
export const FOODS: { v: string; label: string }[] = [
  { v: "none", label: tk("No food, or just snacks") },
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
  { v: "any", label: tk("Not sure") },
];

/** A kind of wine the sommelier can name. grape: the list's own spelling (lib/search.worker.ts finds by it). */
export interface Kind { id: string; grape?: string; type: string; name: string; body: number; tannin: number; acid: number; fruit: number; sweet: number }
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
  K("carmenere", "Red", "Carménère", "Carmenère", 2, 2, 2, 3),
  K("pinotage", "Red", "Pinotage", "Pinotage", 3, 2, 2, 2),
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
  any: () => 0, // "Not sure": no kind preferred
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
  stew: [
    { id: "nebbiolo", why: tk("Slow-cooked meat and Nebbiolo: the long braise softens its grip, and its roses and tar lift the sauce.") },
    { id: "touriga", why: tk("Portugal's best red grape, dark and floral. Deep enough for a long-cooked stew.") },
  ],
  duck: [
    { id: "pinot", why: tk("Duck and Pinot Noir: its cherry and acidity cut the rich fat. A pairing sommeliers never tire of.") },
    { id: "gamay", why: tk("Serve this red a little chilled: light and juicy, its bright fruit loves duck.") },
  ],
  pork: [
    { id: "chenin", why: tk("Pork and apple are old friends: Chenin brings the apple, with honey and freshness.") },
    { id: "gamay", why: tk("A light, juicy red served cool: just right for pork.") },
  ],
  creamy: [
    { id: "chenin", why: tk("Its bright acidity cuts through the cream, its honey loves the butter.") },
    { id: "viognier", why: tk("Round and soft like the dish, with peach and blossom.") },
  ],
  mushroom: [
    { id: "nebbiolo", why: tk("Earthy like the mushrooms: Nebbiolo with truffle is Piedmont's own feast.") },
    { id: "pinot", why: tk("Forest floor in the glass, mushrooms on the plate: they were made for each other.") },
  ],
  richfish: [
    { id: "pinot", why: tk("A red with salmon or tuna: silky, light Pinot Noir is a sommelier's favourite surprise.") },
    { id: "rose", why: tk("A dry rosé has the body for salmon and the freshness for fish.") },
  ],
  dessert: [
    { id: "moscato", why: tk("Light, sweet and gently fizzy, it makes any fruit dessert sing.") },
    { id: "riesling", why: tk("A sweet Riesling's acidity keeps cream and fruit fresh. The wine should be sweeter than the dessert.") },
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

/** The food answer as dish kinds: a button's id, "none", or a dish typed in words ("lamb curry"). */
export const dishOf = (food: string): DishKind[] => {
  if (!food || food === "none") return [];
  // a mixed meal from the buttons: "mix:steak,whitefish"
  if (food.startsWith("mix:")) return food.slice(4).split(",").map((id) => DISHES.find((x) => x.id === id)).filter((d): d is DishKind => !!d);
  const d = DISHES.find((x) => x.id === food);
  return d ? [d] : dishKinds(food);
};
// Dish kinds without lines of their own take the nearest one's ("lamb" goes as red meat)
const NEAR: Record<string, string> = { lamb: "steak", bbq: "steak", fried: "none", starter: "none", hardcheese: "cheese", softcheese: "cheese", bluecheese: "cheese" };
const insistKey = (food: string) => { const id = dishOf(food)[0]?.id ?? "none"; return NEAR[id] ?? id; };

// The sommelier's word on each kind of wine: what it is like, and why it earns its place.
const VOICE: Record<string, string> = {
  cab: tk("Cabernet Sauvignon: blackcurrant, cedar and firm tannin. Structure that stands up to anything rich."),
  syrah: tk("Syrah: dark berries, black pepper and smoke. Generous, but with a savoury edge."),
  malbec: tk("Malbec: plush plum and violet, soft and round. Easy to love from the first sip."),
  merlot: tk("Merlot: ripe plum, smooth and velvety. The red that pleases everyone at the table."),
  pinot: tk("Pinot Noir: cherry, forest floor, silky and light. Elegance rather than power."),
  tempranillo: tk("Tempranillo: cherry, leather and vanilla from the oak. Spain's great red, warm and savoury."),
  sangiovese: tk("Sangiovese: sour cherry, herbs and lively acidity. Made to be drunk with food."),
  grenache: tk("Grenache: strawberry and spice, juicy and warm, with soft tannin."),
  nebbiolo: tk("Nebbiolo: roses, tar and firm tannin. Pale in colour, never light in character."),
  zinfandel: tk("Zinfandel: jammy blackberry and spice. Big, ripe and fun."),
  gamay: tk("Gamay: crunchy red fruit and almost no tannin. A red you can serve cool."),
  cabfranc: tk("Cabernet Franc: raspberry, violet and a leafy freshness. Fragrant and never heavy."),
  carignan: tk("Carignan: dark fruit and Mediterranean herbs, from old vines that give it depth."),
  tannat: tk("Tannat: very dark and very firm. Made for meat."),
  barbera: tk("Barbera: bright cherry and high acidity with soft tannin. Fresh and very food friendly."),
  nerodavola: tk("Nero d'Avola: ripe black cherry and spice, warm like Sicily."),
  touriga: tk("Touriga Nacional: blackberry and violet, deep and floral."),
  carmenere: tk("Carménère: ripe plum, a hint of green pepper and spice. Chile's own red, soft and generous."),
  pinotage: tk("Pinotage: dark berries, smoke and a touch of coffee. South Africa's own red, made for the braai."),
  sauvblanc: tk("Sauvignon Blanc: citrus, cut grass and zing. Crisp and refreshing."),
  chardonnay: tk("Chardonnay: from crisp apple to buttery and toasty when oaked. Round and generous."),
  riesling: tk("Riesling: lime, peach and racy acidity, sometimes a touch of sweetness. Endlessly versatile."),
  pinotgrigio: tk("Pinot Grigio: pear and lemon, light and clean. Never in the way."),
  gewurz: tk("Gewürztraminer: lychee, rose and ginger. Exotic and perfumed."),
  chenin: tk("Chenin Blanc: apple, honey and bright acidity. From bone dry to sweet."),
  albarino: tk("Albariño: peach, citrus and a salty sea breeze."),
  assyrtiko: tk("Assyrtiko: lemon and stone, bone dry and mineral."),
  gruner: tk("Grüner Veltliner: green apple and white pepper, crisp and savoury."),
  viognier: tk("Viognier: apricot and blossom, full and soft."),
  rose: tk("Rosé: red fruit with the freshness of a white. It goes with almost everything."),
  sparkling: tk("Bubbles: fresh, lively and festive. The fizz cleans your palate after each bite."),
  prosecco: tk("Prosecco: pear and apple with light, frothy bubbles. Easy and cheerful."),
  moscato: tk("Moscato: grapes and orange blossom, sweet and gently fizzy."),
  port: tk("Port: rich, sweet and strong, with dark fruit and spice. For the end of the meal."),
};
export const voiceOf = (id: string) => VOICE[id] ?? "";
// Insist lines that name the grape's home: used only for a bottle from there
const HOME: Record<string, string> = { tannat: "Uruguay", touriga: "Portugal", assyrtiko: "Greece", albarino: "Spain", nerodavola: "Italy" };
export const fromHome = (id: string, country: string) => !HOME[id] || HOME[id] === country;

// The classic pairing's reason when there's no food: what the moment asks for.
const MOMENT_WHY: Record<Occasion, string> = {
  dinner: tk("A dinner at home wants a wine that is easy to like and goes with most dishes."),
  date: tk("For a date: elegant and aromatic, never heavy."),
  party: tk("For a crowd: fruity, fresh and easy to drink, a wine nobody has to think about."),
  outdoors: tk("Outdoors: something you can chill, fresh and light."),
  celebrate: tk("A celebration calls for bubbles."),
  gift: tk("A gift should be a classic name, something that impresses."),
  relax: tk("For a quiet evening: the style you enjoy most."),
};
/** Why "The classic": the food's own sommelier rule (or the moment's), then the wine itself. */
export function classicWhy(k: Kind, a: Answers): string[] {
  // a mixed meal: the rule of the dish this wine suits best (never the steak's rule under a white)
  const one = (d: DishKind) => pairScore({ type: k.type, grapes: k.grape ? [k.grape] : [], name: k.name }, [d]).score;
  const d = [...dishOf(a.food)].sort((x, y) => one(y) - one(x))[0];
  return [d ? d.why : MOMENT_WHY[a.occasion], voiceOf(k.id)].filter(Boolean);
}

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
export function recommend(a: Answers, rated: Rated[], no: Record<string, number> = {}): { you: Kind[]; insists: { kind: Kind; why: string }[]; classic: Kind[]; split: { dish: DishKind; kind: Kind }[] | null } {
  const moment = MOMENT[a.occasion];
  // "Not for me": once, it counts against that kind and the sommelier stops insisting on it; twice, it's gone
  const nope = (k: Kind) => Math.min(no[k.id] ?? 0, 2) * 1.5;
  const scored = KINDS.filter((k) => (no[k.id] ?? 0) < 2).map((k) => {
    const food = foodScore(k, a.food);
    return { k, food, total: food * 1.4 + tasteScore(k, rated, a.taste) * (a.occasion === "relax" ? 2.5 : 1.8) + moment(k) + seasonBonus(k, a.season) - nope(k) };
  }).filter((x) => x.food >= 1); // never a clash with the food
  const you = [...scored].sort((x, y) => y.total - x.total).map((x) => x.k);
  const classic = [...scored].sort((x, y) => y.food + moment(y.k) * 0.5 - nope(y.k) - (x.food + moment(x.k) * 0.5 - nope(x.k))).map((x) => x.k);
  const tried = triedKinds(rated);
  const ok = new Set(scored.filter((x) => !no[x.k.id]).map((x) => x.k.id));
  // with food, the food's pairing first; without, the moment's (a gift, a date) first
  const byFood = INSISTS[insistKey(a.food)] ?? [], byMoment = INSISTS[a.occasion] ?? [];
  const lines = (a.food === "none" ? [...byMoment, ...byFood] : [...byFood, ...byMoment]).filter((x) => ok.has(x.id) || (a.food === "none" && !no[x.id] && byId.has(x.id)));
  // not tried first, then the rest; not the "for you" first choice
  const insists = [...lines.filter((x) => !tried.has(x.id)), ...lines.filter((x) => tried.has(x.id))]
    .filter((x) => x.id !== you[0]?.id).map((x) => ({ kind: byId.get(x.id)!, why: x.why }));
  return { you, insists, classic, split: splitMeal(a, rated, no) };
}

/** Below this, no wine really works with every dish of a mixed meal (steak and fish: 1 of 3). */
export const SPLIT_BELOW = 1.5;
/** A mixed meal whose dishes pull apart: the sommelier says so, and names one wine for each dish. */
export function splitMeal(a: Answers, rated: Rated[], no: Record<string, number> = {}): { dish: DishKind; kind: Kind }[] | null {
  const dishes = dishOf(a.food);
  if (dishes.length < 2) return null;
  const kinds = KINDS.filter((k) => (no[k.id] ?? 0) < 2);
  if (Math.max(...kinds.map((k) => foodScore(k, a.food))) >= SPLIT_BELOW) return null;
  const used = new Set<string>();
  return dishes.map((d) => {
    const one = (k: Kind) => pairScore({ type: k.type, grapes: k.grape ? [k.grape] : [], name: k.name }, [d]).score;
    const best = [...kinds].filter((k) => !used.has(k.id)).sort((x, y) => one(y) * 2 + tasteScore(y, rated, a.taste) - (one(x) * 2 + tasteScore(x, rated, a.taste)))[0];
    used.add(best.id);
    return { dish: d, kind: best };
  });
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
    voiceOf(k.id),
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
  const kinds = dishOf(a.food);
  const food = kinds.length ? pairScore({ type: w.type, grapes: w.grapes ?? [], name: w.name, region: w.region }, kinds).score : 1.5;
  if (kinds.length && food < 1.8) return 0; // a cellar bottle is offered only when it really goes with the food
  const k = kindOfWine(w);
  const extra = k ? MOMENT[a.occasion](k) + seasonBonus(k, a.season) : 0;
  if (a.food === "none" && extra < 0.8) return 0; // no food: it must suit the moment itself
  return food + extra;
}

/** The food answer in words: a button, a mixed meal ("Fish + Cheese"), or a dish id. Untranslated parts: pass each through tr. */
export function foodWords(f: string, tr: (s: string) => string): string {
  if (f.startsWith("mix:")) return f.slice(4).split(",").map((x) => foodWords(x, tr)).join(" + ");
  const b = FOODS.find((o) => o.v === f);
  if (b) return tr(b.label);
  const d = DISHES.find((x) => x.id === f);
  return d ? tr(d.name) : f;
}

/** A wine on a restaurant's list or a shop's shelf, for the meal told to the sommelier; null with no food to match. */
export function mealFit(w: { type: string; grapes?: string[]; name?: string; region?: string }, food: string): Pairing | null {
  const kinds = dishOf(food);
  return kinds.length && w.type ? pairScore({ type: w.type, grapes: w.grapes ?? [], name: w.name, region: w.region }, kinds) : null;
}

/**
 * What to ask the waiter or the shop for when the wines named aren't there: a style anyone can answer, and
 * up to three kinds of it, from the sommelier's own picks (kinds of the first pick's colour).
 */
export function askFor(ids: string[]): { style: string; names: string[] } | null {
  const kinds = [...new Set(ids)].map((id) => byId.get(id)).filter((k): k is Kind => !!k);
  if (!kinds.length) return null;
  const k = kinds[0];
  const style = k.type === "Red" ? (k.body >= 3 ? tk("a full-bodied red") : k.body <= 1 ? tk("a light, fresh red") : tk("a medium-bodied red"))
    : k.type === "White" ? (k.sweet >= 1 || k.fruit >= 3 && k.acid <= 1 ? tk("an aromatic white") : k.acid >= 3 ? tk("a crisp, dry white") : k.body >= 2 ? tk("a rounder, fuller white") : tk("a dry, light white"))
    : k.type === "Rosé" ? tk("a dry rosé") : k.type === "Sparkling" ? tk("a sparkling wine") : tk("a sweet dessert wine");
  return { style, names: kinds.filter((x) => x.type === k.type).slice(0, 3).map((x) => x.name) };
}
