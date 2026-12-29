// A shop receipt, photographed: its lines become items (name, how many, price a bottle), so the wines on
// it can go into the cellar in one tap. Only lines that look like wine are kept or shown: a receipt also
// lists bread and milk, which are nobody's business. Read on the phone (lib/ocr.ts readListLines).
import { groupLines, noisy, unglue, type ReadLine } from "./wineList";
import { yearIn } from "./text";
import { norm } from "./normalize";
import { readHebrew } from "./hebrewNames";

/** barcode: the product's barcode when the line shows one (Israeli receipts print it on every line). */
export interface Item { text: string; qty: number; price: number | null; year: number | null; barcode?: string; y?: number }

/** Totals, payment, the shop's own details: never an item. */
const NOT_ITEM = /סה"?כ|סך הכל|לתשלום|מע"?מ|עודף|מזומן|אשראי|ויזה|כרטיס|הנחה|מבצע|קופה|קופאי|חשבונית|קבלה|תאריך|שעה|ח\.?פ\.?|עוסק|טלפון|(?:^|\s)טל(?=[\s:.]|$)|total|subtotal|\bvat\b|\btax\b|change|cash|visa|mastercard|amex|\bcard\b|discount|receipt|invoice|thank|\bdate\b|\btime\b|\btel\b|balance|\btip\b|\bpaid\b|payment/i;

/** Words that say a line is wine (Hebrew, as Israeli receipts print it, and the usual Latin ones). */
const WINE = /יין|יינות|יקב|קברנה|קברנ|מרלו|שרדונה|סוביניון|סובניון|שיראז|סירה|פינו|ריזלינג|מוסקטו|רוזה|אדום|לבן|קאווה|שמפניה|פרוסקו|גוורצ|מלבק|טמפרניו|קיאנטי|ברולו|בורדו|ברדו|זינפנדל|פטיט|קריניאן|ויונייה|מוסקט|חצי יבש|\bwines?\b|\bvin\b|\bvino\b|\bwein\b|winery|ch[aâ]teau|domaine|bodega|cabernet|merlot|chardonnay|sauvignon|shiraz|syrah|pinot|riesling|moscato|muscat|\bros[eé]\b|\bred\b|\bwhite\b|\bbrut\b|\bcava\b|champagne|prosecco|malbec|tempranillo|chianti|rioja|bordeaux|zinfandel|grenache|carignan|\bblanc\b|\brouge\b|\brosso\b|\bbianco\b|\btinto\b|\bblanco\b|reserv|riserva|cuv[eé]e|gew[uü]rz|\bcab\b|\bsauv\b|\bchard\b/i;
export const wineLike = (t: string) => WINE.test(t);

const PRICE = /\d{1,5}[.,]\d{2}(?!\d)/g;

/** One receipt line into an item, or null for a total, a payment line or noise. */
export function itemOf(raw: string): Item | null {
  const t = unglue(raw).replace(/\s+/g, " ").trim();
  if (!t || NOT_ITEM.test(t)) return null;
  // "2 x 44.90", "2X44.90", "x2", "2 יח'", "2 @ 120.00"; an x on its own only ("mx 77" is a misread letter)
  const times = t.match(/(?:^|\s)(\d{1,2})\s*[x×X*@]\s*(\d{1,5}[.,]\d{2})/);
  const qtyWord = t.match(/(?:(?:^|\s)[x×X]\s*(\d{1,2})(?![\d.,]))|(?:(?:^|\s)(\d{1,2})\s*(?:יח'?|יחידות|units?|pcs|btls?|bottles?)(?:\s|$))/);
  const prices = (t.match(PRICE) ?? []).map((p) => Number(p.replace(",", ".")));
  // "X 39.90 … 79.80" with the count misread: the line total over the bottle price
  const each = t.match(/(?:^|\s)[x×X*@]\s*(\d{1,5}[.,]\d{2})/);
  const eachPrice = each ? Number(each[1].replace(",", ".")) : null;
  // else a bottle price and a line total ("39.90 … 79.80"): the count is one over the other
  const base = eachPrice ?? (prices.length >= 2 ? Math.min(...prices) : null);
  const total = base ? Math.max(...prices.filter((p) => p !== base), 0) : 0;
  const ratio = base && total && total / base >= 2 ? total / base : 0;
  const counted = Number(times?.[1] ?? qtyWord?.[1] ?? qtyWord?.[2] ?? (ratio && Math.abs(ratio - Math.round(ratio)) < 0.02 ? Math.round(ratio) : 1));
  const qty = counted >= 1 && counted <= 24 ? counted : 1;
  const unit = times ? Number(times[2].replace(",", ".")) : eachPrice ?? (ratio && qty > 1 ? base : prices.length ? prices[prices.length - 1] / qty : null);
  const year = yearIn(t);
  const barcode = t.match(/(?:^|\D)(\d{8}|\d{12,14})(?!\d)/)?.[1];
  const text = t
    .replace(/\b\d{7,}\b/g, " ") // barcodes
    .replace(/(?:^|\s)\d{0,2}\s*[x×X*@]\s*\d{1,5}[.,]\d{2}/g, " ")
    .replace(PRICE, " ")
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:ml|מל|מ"ל|מ''ל|ליטר|lt?|cl)(?=\s|$)/gi, " ")
    .replace(/(?:^|\s)(?:750|375|1500|187)(?=\s|$)/g, " ")
    .replace(/(?:(?:^|\s)[x×X]\s*\d{1,2}(?![\d.,]))|(?:\b\d{1,2}\s*(?:יח'?|יחידות|units?|pcs|btls?|bottles?)(?=\s|$))/gi, " ")
    .replace(/\b(19[5-9]\d|20[0-4]\d)\b/g, " ")
    .replace(/(?:^|\s)[-–]?\d+(?:[.,]\d+)?(?=\s|$)/g, " ")
    .replace(/[₪$€£*#|<>\p{M}]/gu, " ")
    .replace(/(?:^|\s)\p{L}(?=\s|$)/gu, " ") // stray letters the reader adds ("ל גליל מרלו דלתון א")
    .replace(/\s+/g, " ")
    .trim();
  const named = (text.match(/\p{L}/gu) ?? []).length >= 3 && !noisy(text);
  if (!named && !barcode) return null;
  return { text: named ? text : "", qty, price: unit !== null && unit > 0 && unit < 100000 ? Math.round(unit * 100) / 100 : null, year, ...(barcode ? { barcode } : {}) };
}

/** The items on a receipt, top to bottom, with how far down each is. */
export function itemsOf(lines: ReadLine[]): Item[] {
  return groupLines(lines).flatMap((g) => { const i = itemOf(g.text); return i ? [{ ...i, y: g.y }] : []; });
}

/** Words that name no particular wine: a grape, a colour, a style. A receipt line and a wine sharing
 *  only these ("פרוס" read as Prosecco) is no match. */
const COMMON = new Set(["wine", "red", "white", "rose", "dry", "sweet", "semi", "brut", "sparkling", "reserve", "reserva", "riserva",
  "classic", "selected", "special", "collection", "estate", "winery", "wines", "vineyards", "cellars", "blend", "cuvee", "prosecco",
  "cava", "champagne", "moscato", "port", "chateau", "domaine", "bodega", "kosher", "organic", "the", "and", "de", "du", "la", "le",
  "del", "di", "yayin", "yekev", "yekevei", "יין", "יקב", "יקבי", "אדום", "לבן", "רוזה", "יבש", "חצי", "מתוק", "כשר"]);

/** Does the line name this wine (its producer or its own name), not only its grape or colour? */
export function namesWine(line: string, wine: { winery: string; name: string }, grapes: Set<string>): boolean {
  const own = (t: string) => norm(t).split(" ").filter((w) => w.length >= 3 && !COMMON.has(w) && !grapes.has(w));
  const said = new Set([...own(line), ...own(readHebrew(line, { misread: true }).text)]);
  return own(`${wine.winery} ${wine.name}`).some((w) => said.has(w));
}
