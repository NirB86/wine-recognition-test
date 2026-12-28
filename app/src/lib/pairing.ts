// Dish pairing: "what are we eating?" -> which of your bottles go with it, and why. The dish is read
// into kinds (grilled red meat, spicy food, tomato…) by words in English, Hebrew, Spanish and French;
// each kind scores grapes by common sommelier rules (tannin with red meat, acidity with tomato, low
// tannin and a touch of sweetness with spice, a sweeter wine than the dessert). No internet needed.
import { kindOf } from "./serving";
import { tk } from "./i18n";

type Style = "red" | "white" | "rose" | "sparkling" | "sweet" | "fortified";
export interface DishKind {
  id: string;
  name: string;
  /** Words that name it. Latin words match whole words; Hebrew anywhere in a word (prefixes). */
  words: string[];
  best: string[];
  good: string[];
  /** Grapes that clash, with the reason. */
  avoid?: string[];
  styles: Partial<Record<Style, number>>;
  why: string;
}

export const DISHES: DishKind[] = [
  { id: "steak", name: tk("Grilled red meat"), words: ["steak", "entrecote", "ribeye", "sirloin", "burger", "hamburger", "beef", "asado", "mangal", "grill", "bbq meat", "סטייק", "אנטריקוט", "המבורגר", "בקר", "מנגל", "על האש", "פילה", "צלעות בקר", "filete", "chuletón", "ternera", "bœuf", "boeuf", "entrecôte", "côte de boeuf"],
    best: ["cabernet sauvignon", "malbec", "syrah", "shiraz", "tempranillo", "tannat"], good: ["merlot", "cabernet franc", "zinfandel", "primitivo", "nebbiolo", "sangiovese", "petit verdot", "carmen"],
    styles: { red: 2, rose: 0.5 }, why: tk("Tannin and dark fruit stand up to grilled red meat.") },
  { id: "lamb", name: tk("Lamb"), words: ["lamb", "kebab", "kabab", "lamb chops", "כבש", "טלה", "קבב", "צלעות טלה", "cordero", "agneau", "gigot"],
    best: ["syrah", "shiraz", "cabernet sauvignon", "tempranillo", "grenache", "garnacha"], good: ["malbec", "cabernet franc", "nebbiolo", "mourv", "monastrell", "carignan", "merlot"],
    styles: { red: 2, rose: 1 }, why: tk("Herbs and spice in the wine suit lamb.") },
  { id: "stew", name: tk("Slow-cooked meat"), words: ["stew", "braised", "goulash", "ragu", "ragù", "pot roast", "brisket", "cholent", "osso buco", "תבשיל", "צלי", "חמין", "גולאש", "אסאדו", "estofado", "guiso", "ragoût", "daube", "bourguignon", "pot-au-feu"],
    best: ["syrah", "shiraz", "nebbiolo", "cabernet sauvignon", "malbec", "corvina"], good: ["merlot", "tempranillo", "sangiovese", "grenache", "carignan", "zinfandel"],
    styles: { red: 2 }, why: tk("Deep, savoury dishes want a full red with some age.") },
  { id: "bbq", name: tk("Barbecue and smoked"), words: ["barbecue", "bbq", "ribs", "smoked", "sausage", "sausages", "pulled pork", "ברביקיו", "מעושן", "נקניקיות", "צלעות", "קבנוס", "ahumado", "salchicha", "fumé", "saucisse"],
    best: ["syrah", "shiraz", "zinfandel", "primitivo", "malbec"], good: ["grenache", "cabernet sauvignon", "tempranillo", "carmen", "pinotage"],
    styles: { red: 2, rose: 1 }, why: tk("Ripe, spicy reds match smoke and char.") },
  { id: "shawarma", name: tk("Shawarma and Middle Eastern meat"), words: ["shawarma", "shwarma", "kofta", "meorav", "שווארמה", "שוארמה", "מעורב", "קציצות קבב", "כבד", "סיניה", "kufta"],
    best: ["syrah", "shiraz", "grenache", "carignan"], good: ["zinfandel", "malbec", "tempranillo", "cabernet franc", "merlot"],
    styles: { red: 2, rose: 2 }, why: tk("Spiced, juicy reds and fuller rosés suit warm spices.") },
  { id: "chicken", name: tk("Chicken and poultry"), words: ["chicken", "turkey", "poultry", "roast chicken", "עוף", "פרגית", "הודו", "חזה עוף", "כרעיים", "pollo", "pavo", "poulet", "volaille", "dinde"],
    best: ["chardonnay", "pinot noir"], good: ["merlot", "grenache", "viognier", "chenin", "gamay", "rousanne", "marsanne", "sémillon", "semillon"],
    styles: { white: 1.5, red: 1, rose: 1.5, sparkling: 1 }, why: tk("Chicken is gentle: a round white or a light red, nothing too strong.") },
  { id: "fried", name: tk("Fried food"), words: ["schnitzel", "fried", "fries", "tempura", "fish and chips", "nuggets", "שניצל", "מטוגן", "צ'יפס", "ציפס", "טמפורה", "frito", "frite", "frites", "beignet"],
    best: [], good: ["sauvignon blanc", "riesling", "albari", "grüner", "gruner", "chenin", "pinot grigio", "pinot gris"],
    styles: { sparkling: 3, white: 1.5, rose: 1.5, red: 0.8 }, why: tk("Bubbles and acidity cut through the fat.") },
  { id: "duck", name: tk("Duck"), words: ["duck", "goose", "ברווז", "אווז", "pato", "canard", "magret"],
    best: ["pinot noir"], good: ["merlot", "grenache", "zinfandel", "syrah", "shiraz", "riesling", "nebbiolo"],
    styles: { red: 1.5 }, why: tk("Fruity, fresh reds balance rich duck.") },
  { id: "pork", name: tk("Pork"), words: ["pork", "ham", "bacon", "pork chop", "חזיר", "בייקון", "cerdo", "jamón", "porc", "jambon"],
    best: ["pinot noir", "riesling", "zinfandel"], good: ["grenache", "chenin", "pinot gris", "gamay", "tempranillo", "chardonnay"],
    styles: { red: 1.2, white: 1.2, rose: 1.5 }, why: tk("Pork likes fruit and freshness more than big tannin.") },
  { id: "whitefish", name: tk("White fish"), words: ["fish", "sea bass", "bream", "cod", "hake", "sole", "tilapia", "ceviche", "דג", "דגים", "דניס", "לברק", "מוסר", "בורי", "אמנון", "סביצ'ה", "pescado", "merluza", "lubina", "poisson", "cabillaud", "bar", "dorade"],
    best: ["sauvignon blanc", "albari", "pinot grigio", "vermentino", "chablis", "assyrtiko", "verdejo"], good: ["riesling", "grüner", "gruner", "chenin", "chardonnay", "muscadet", "melon"],
    avoid: ["cabernet sauvignon", "syrah", "shiraz", "malbec", "tannat", "nebbiolo"],
    styles: { white: 2, sparkling: 2, rose: 1.5, red: 0.3 }, why: tk("Crisp whites lift delicate fish; tannin makes fish taste metallic.") },
  { id: "richfish", name: tk("Salmon and tuna"), words: ["salmon", "tuna", "trout", "סלמון", "טונה", "פורל", "salmón", "atún", "saumon", "thon", "truite"],
    best: ["pinot noir", "chardonnay"], good: ["grenache", "gamay", "viognier", "rosé", "riesling", "pinot gris"],
    avoid: ["cabernet sauvignon", "tannat", "nebbiolo"],
    styles: { white: 1.5, rose: 2, red: 1, sparkling: 1.5 }, why: tk("Oily fish can take a rich white, a rosé or a light red.") },
  { id: "seafood", name: tk("Seafood and sushi"), words: ["seafood", "shrimp", "prawns", "calamari", "squid", "oysters", "mussels", "sushi", "sashimi", "lobster", "פירות ים", "שרימפס", "קלמרי", "סושי", "סשימי", "צדפות", "mariscos", "gambas", "calamares", "fruits de mer", "crevettes", "huîtres", "moules"],
    best: ["sauvignon blanc", "albari", "riesling", "muscadet", "melon", "assyrtiko"], good: ["pinot grigio", "chardonnay", "vermentino", "verdejo", "grüner", "gruner", "chenin"],
    avoid: ["cabernet sauvignon", "syrah", "shiraz", "malbec", "tannat", "nebbiolo"],
    styles: { sparkling: 3, white: 2, rose: 1.5, red: 0.3 }, why: tk("Salty, delicate seafood loves bubbles and crisp whites.") },
  { id: "spicy", name: tk("Spicy food"), words: ["spicy", "curry", "thai", "indian", "chili", "chilli", "szechuan", "pad thai", "ramen", "chinese", "mexican", "tacos", "harissa", "schug", "חריף", "חריפה", "קארי", "תאילנדי", "הודי", "סיני", "סחוג", "חריסה", "מקסיקני", "טאקו", "picante", "curri", "épicé", "piquant"],
    best: ["riesling", "gewürz", "gewurz"], good: ["pinot gris", "pinot grigio", "chenin", "grenache", "garnacha", "zinfandel", "gamay", "viognier", "torront", "muscat", "moscato"],
    avoid: ["cabernet sauvignon", "nebbiolo", "tannat", "malbec", "petit verdot"],
    styles: { white: 1.5, rose: 2, sparkling: 1.5, red: 0.8, sweet: 1.5 }, why: tk("Low tannin and a touch of sweetness cool the heat; tannin and alcohol make spice burn.") },
  { id: "tomato", name: tk("Pizza and tomato dishes"), words: ["pizza", "tomato", "bolognese", "lasagna", "lasagne", "marinara", "arrabbiata", "meatballs", "shakshuka", "parmigiana", "פיצה", "עגבני", "בולונז", "לזניה", "שקשוקה", "קציצות", "פרמיג'אנה", "tomate", "albóndigas", "pizza margherita", "boulettes"],
    best: ["sangiovese", "barbera", "montepulciano", "primitivo", "zinfandel", "nero d"], good: ["grenache", "merlot", "tempranillo", "aglianico", "dolcetto", "syrah"],
    styles: { red: 2, rose: 1.5 }, why: tk("High-acid Italian reds match the tomato's acidity.") },
  { id: "creamy", name: tk("Creamy pasta and risotto"), words: ["cream", "creamy", "alfredo", "carbonara", "risotto", "mac and cheese", "gratin", "quiche", "שמנת", "קרם", "קרבונרה", "ריזוטו", "רוזה פסטה", "פסטה רוזה", "נטה", "crema", "nata", "crème", "crémeux"],
    best: ["chardonnay", "viognier"], good: ["chenin", "pinot gris", "pinot noir", "sémillon", "semillon", "roussanne", "marsanne"],
    styles: { white: 2, sparkling: 1.5, red: 0.8 }, why: tk("A round, creamy white matches a creamy dish.") },
  { id: "mushroom", name: tk("Mushrooms and truffle"), words: ["mushroom", "mushrooms", "truffle", "porcini", "פטריות", "פטריה", "כמהין", "טראפל", "setas", "champiñones", "trufa", "champignons", "truffe", "cèpes"],
    best: ["pinot noir", "nebbiolo"], good: ["chardonnay", "merlot", "sangiovese", "tempranillo", "gamay"],
    styles: { red: 1.5, white: 1 }, why: tk("Earthy wines meet earthy flavours.") },
  { id: "veg", name: tk("Salads, vegetables and mezze"), words: ["salad", "vegetables", "veggie", "vegan", "vegetarian", "mezze", "hummus", "falafel", "tabbouleh", "sabich", "סלט", "ירקות", "צמחוני", "טבעוני", "חומוס", "פלאפל", "טאבולה", "סביח", "מזטים", "ensalada", "verduras", "salade", "légumes"],
    best: ["sauvignon blanc", "vermentino", "albari"], good: ["pinot grigio", "grenache", "gamay", "verdejo", "grüner", "gruner", "assyrtiko", "chenin"],
    styles: { rose: 2.5, white: 2, sparkling: 1.5, red: 0.8 }, why: tk("Fresh acidity and herbal notes suit greens, tahini and mezze.") },
  { id: "hardcheese", name: tk("Aged and hard cheese"), words: ["parmesan", "cheddar", "manchego", "gouda", "comté", "pecorino", "hard cheese", "aged cheese", "גבינה צהובה", "גבינות קשות", "פרמזן", "צ'דר", "queso curado", "fromage affiné"],
    best: ["cabernet sauvignon", "tempranillo", "nebbiolo", "sangiovese"], good: ["syrah", "shiraz", "merlot", "malbec", "touriga", "chardonnay"],
    styles: { red: 2, fortified: 2 }, why: tk("Salty, nutty cheese softens a firm red.") },
  { id: "softcheese", name: tk("Soft and goat cheese"), words: ["brie", "camembert", "goat cheese", "feta", "mozzarella", "burrata", "labneh", "ricotta", "soft cheese", "גבינת עיזים", "עיזים", "בושה", "ברי", "קממבר", "פטה", "בולגרית", "לבנה", "מוצרלה", "בוראטה", "גבינה לבנה", "queso de cabra", "chèvre", "fromage frais"],
    best: ["sauvignon blanc", "chardonnay", "pinot noir"], good: ["chenin", "gamay", "riesling", "rosé"],
    styles: { white: 2, sparkling: 2, rose: 1.5, red: 1 }, why: tk("Fresh whites and bubbles match creamy, tangy cheese.") },
  { id: "bluecheese", name: tk("Blue cheese"), words: ["blue cheese", "roquefort", "gorgonzola", "stilton", "גבינה כחולה", "רוקפור", "גורגונזולה", "queso azul", "bleu"],
    best: [], good: [], styles: { fortified: 3, sweet: 3, red: 1 }, why: tk("Sweet wine against salty blue cheese is a classic.") },
  { id: "cheese", name: tk("Cheese board"), words: ["cheese", "cheeses", "cheese board", "גבינה", "גבינות", "פלטת גבינות", "queso", "quesos", "fromage", "fromages", "plateau de fromages"],
    best: ["pinot noir", "chardonnay"], good: ["tempranillo", "merlot", "riesling", "sauvignon blanc", "sangiovese"],
    styles: { red: 1.5, white: 1.5, sparkling: 1.5, fortified: 2 }, why: tk("A mixed board is easiest with a medium red, a fresh white or bubbles.") },
  { id: "starter", name: tk("Snacks and starters"), words: ["snacks", "aperitif", "appetizer", "starter", "olives", "nuts", "charcuterie", "antipasti", "tapas", "chips", "נשנושים", "אפריטיף", "מנה ראשונה", "זיתים", "אגוזים", "נקניקים", "אנטיפסטי", "טאפאס", "aperitivo", "entrantes", "apéritif", "apéro", "charcuterie"],
    best: [], good: ["sauvignon blanc", "gamay", "pinot noir", "albari", "pinot grigio", "grenache"],
    styles: { sparkling: 3, rose: 2, white: 2, red: 1.2, fortified: 1 }, why: tk("Bubbles and light wines open the appetite.") },
  { id: "chocolate", name: tk("Chocolate desserts"), words: ["chocolate", "brownie", "brownies", "chocolate cake", "שוקולד", "בראוניז", "עוגת שוקולד", "chocolat"],
    best: [], good: [], styles: { fortified: 3, sweet: 2, red: 0.3 }, why: tk("Chocolate needs a sweet, strong wine like port; dry wines taste sour next to it.") },
  { id: "dessert", name: tk("Fruit and cream desserts"), words: ["dessert", "cake", "tart", "pie", "cheesecake", "tiramisu", "ice cream", "pastry", "baklava", "malabi", "קינוח", "עוגה", "עוגת גבינה", "טירמיסו", "גלידה", "פאי", "בקלאווה", "מלבי", "postre", "tarta", "pastel", "tarte", "gâteau", "glace"],
    best: ["moscato", "muscat"], good: ["riesling", "sémillon", "semillon", "chenin", "furmint"],
    styles: { sweet: 3, fortified: 2, sparkling: 1.2, red: 0.2, white: 0.4 }, why: tk("The wine should be at least as sweet as the dessert.") },
];

const HEBREW = /[\u05d0-\u05ea]/;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The dish kinds a typed dish names, most specific first (longest matching word). */
export function dishKinds(text: string): DishKind[] {
  const t = ` ${text.toLowerCase().normalize("NFC")} `;
  const hits: { d: DishKind; len: number }[] = [];
  for (const d of DISHES) {
    let len = 0;
    for (const w of d.words) {
      const ok = HEBREW.test(w) ? t.includes(w) : new RegExp(`(^|[^\\p{L}])${esc(w)}($|[^\\p{L}])`, "u").test(t);
      if (ok) len = Math.max(len, w.length);
    }
    if (len) hits.push({ d, len });
  }
  hits.sort((a, b) => b.len - a.len);
  // "goat cheese" also says "cheese", "chocolate cake" says "cake": the more specific kind wins
  const ids = new Set(hits.map((h) => h.d.id));
  return hits.map((h) => h.d).filter((d) => !(d.id === "cheese" && ["hardcheese", "softcheese", "bluecheese"].some((x) => ids.has(x)))
    && !(d.id === "dessert" && ids.has("chocolate")));
}

export interface WineForPairing { type: string; grapes?: string[]; name?: string; region?: string }
export interface Pairing { score: number; level: "great" | "good" | "ok" | "poor"; clash: boolean }

const styleOf = (type: string): Style => kindOf(type) as Style;

/** How well one wine goes with the dish (one kind or several: "lamb curry" = lamb + spicy). 0-3. */
export function pairScore(w: WineForPairing, kinds: DishKind[]): Pairing {
  if (!kinds.length) return { score: 0, level: "poor", clash: false };
  const grapes = (w.grapes ?? []).map((g) => g.toLowerCase());
  const place = `${w.region ?? ""} ${w.name ?? ""}`.toLowerCase();
  const style = styleOf(w.type);
  let clash = false;
  const per = kinds.map((d) => {
    const has = (list: string[]) => list.some((k) => grapes.some((g) => g.includes(k)) || (k === "chablis" && place.includes("chablis")));
    if (d.avoid && has(d.avoid)) { clash = true; return 0; }
    const base = d.styles[style] ?? (style === "fortified" || style === "sweet" ? 0.2 : 0.6);
    // a grape counts only in a wine of a style the dish takes at all (no red Merlot for blue cheese)
    if (base >= 0.8 && has(d.best)) return 3;
    if (base >= 0.8 && has(d.good)) return Math.max(2, Math.min(base, 3));
    // no grape that suits the dish: "would do" at most, unless the style itself is the point (bubbles
    // with fried food, rosé with mezze, sweet with dessert)
    return base >= 2.5 ? base : Math.min(base, 1.6);
  });
  // several kinds: the weakest decides most (a wine must work with all of the dish)
  const score = per.length === 1 ? per[0] : (Math.min(...per) * 2 + per.reduce((a, b) => a + b, 0) / per.length) / 3;
  const level = score >= 2.6 ? "great" : score >= 1.8 ? "good" : score >= 1.2 ? "ok" : "poor";
  return { score, level, clash };
}

/** Grapes to look for when buying, for the dish (the first kind's best, then good). */
export function grapesToBuy(kinds: DishKind[]): string[] {
  const NAMES: Record<string, string> = { albari: "Albariño", "gewürz": "Gewürztraminer", gewurz: "Gewürztraminer", carmen: "Carmenère", mourv: "Mourvèdre", "nero d": "Nero d'Avola", melon: "Muscadet", muscadet: "Muscadet", chablis: "Chablis", "grüner": "Grüner Veltliner", gruner: "Grüner Veltliner", torront: "Torrontés", shiraz: "Syrah", syrah: "Syrah", garnacha: "Grenache", primitivo: "Zinfandel", semillon: "Sémillon", "sémillon": "Sémillon", "rosé": "Rosé", muscat: "Moscato", moscato: "Moscato" };
  const title = (k: string) => NAMES[k] ?? k.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
  // grapes that suit every part of the dish first ("lamb curry": Grenache before Riesling)
  const score = new Map<string, { s: number; i: number }>();
  let i = 0;
  for (const d of kinds) for (const k of [...d.best, ...d.good]) {
    if (kinds.some((x) => x.avoid?.some((a) => k.includes(a)))) continue;
    const n = title(k);
    if (!score.has(n)) score.set(n, { s: kinds.reduce((t, x) => t + (x.best.some((b) => k.includes(b) || b.includes(k)) ? 3 : x.good.some((g) => k.includes(g) || g.includes(k)) ? 2 : 0), 0), i: i++ });
  }
  return [...score].sort((a, b) => b[1].s - a[1].s || a[1].i - b[1].i).map(([n]) => n).slice(0, 4);
}

/** Which styles to look for when no grape says it (desserts, blue cheese, starters). */
export function stylesToBuy(kinds: DishKind[]): string[] {
  const names: Record<Style, string> = { red: tk("Red"), white: tk("White"), rose: tk("Rosé"), sparkling: tk("Sparkling"), sweet: tk("Dessert"), fortified: tk("Port") };
  const sum = new Map<Style, number>();
  for (const d of kinds) for (const [s, v] of Object.entries(d.styles) as [Style, number][]) sum.set(s, Math.min(sum.get(s) ?? Infinity, v));
  return [...sum].filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).map(([s]) => names[s]);
}
