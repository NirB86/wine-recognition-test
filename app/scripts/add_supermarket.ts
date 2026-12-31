// Add the wines sold by Israel's big supermarket chains, with their barcodes, from the chains' official
// price-transparency files (as collected by github.com/Segalil/israeli-supermarket-prices, MIT).
// Each product becomes its own wine, named as the chain writes it in Hebrew, with the Latin name of
// the winery, grape and colour where the name says them. Products are not linked to wines already in
// the list: by name alone that went wrong too often (Binyamina "Sheba" taken for "Yogev").
// Barcodes already in the list are left as they are. Remove again with
// `python3 scripts/drop_source.py "Israeli supermarkets"`.
//
//   npx tsx scripts/add_supermarket.ts /path/to/israeli-supermarket-prices/data
//   npx tsx scripts/add_supermarket.ts --more <data> scripts/data/branch_wines.csv.gz
//     --more: add only products not in the list yet, beside those added before; the branch file
//     (scripts/fetch_branches.py) adds the wines sold in the chains' branches.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { gunzipSync, crc32 } from "node:zlib";
import { readHebrew, WINERIES } from "../src/lib/hebrewNames";
import { Matcher } from "../src/lib/matcher";
import { norm, tokens } from "../src/lib/normalize";

const P = new URL("../public/data/wines.json", import.meta.url);
const SRC = "Israeli supermarkets";
const more = process.argv[2] === "--more";
const [dir, branchFile] = process.argv.slice(more ? 3 : 2);
const d = JSON.parse(readFileSync(P, "utf8"));
const C = d.cols, T = d.tables;
if (!more && C.origin.some((o: number) => d.origins[o] === SRC)) throw new Error("already added: drop it first, or use --more");
if (!d.origins.includes(SRC)) d.origins.push(SRC);
const origin = d.origins.indexOf(SRC);
const tid = (table: string, v: string) => { let i = T[table].indexOf(v); if (i < 0) { i = T[table].push(v) - 1; if (table === "region") d.regionCountry.push(null); } return i; };

// Every price file: the products whose name says wine (a grape, a wine word), by barcode.
const WINE = /(^|\s)(יין|יינות|קברנה|מרלו|שרדונה|סוביניון|סובניון|שיראז|סירה|פינו|רוזה|מוסקטו|ריסלינג|גוורצטרמינר|מלבק|זינפנדל|קריניאן|טמפרניו|למברוסקו|קאווה|פרוסקו|שמפניה|שאבלי|קיאנטי|ריוחה|פורט|גרנאש|וינו)(\s|$)/;
const NOT = /גביע|מקרר|תירוש|ורמוט|מרטיני (רוסו|ביאנקו|אקסטרה|רוזה|פיירו|ביטר)|(^|\s)סט(\s|$)|קישוט|כדור|טרופל|בטעם|פרלין|(^|\s)גרם|חומץ|מיץ|רוטב|גבינ|עוגה|שוקולד|סוכרי|חרדל|בירה|וודקה|ליקר|ערק|ויסקי|ג'ין|כוס|פותחן|מגש|סבון|נר |בושם|קפה|שמן|ממרח|קרקר|חטיף|גלידה|פסטה|ברנדי|קוניאק|סיידר|קוקטייל|מארז|מתנה|דקנטר|תיק|מחזיק|מעמד|מתלה|ללא אלכוהול|נטול/;
const split = (line: string) => { const out: string[] = []; let cur = "", q = false; for (const ch of line) { if (ch === '"') q = !q; else if (ch === "," && !q) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out; };
const products = new Map<string, { names: Map<string, number>; country: Map<string, number> }>();
for (const f of readdirSync(dir).filter((f) => /^israeli_prices_.*\.csv\.gz$/.test(f)).sort()) {
  const lines = gunzipSync(readFileSync(`${dir}/${f}`)).toString("utf8").replace(/^\ufeff/, "").split("\n");
  const head = split(lines[0]);
  const [iBc, iName, iCountry, iUnit] = ["ברקוד", "שם מוצר", "ארץ ייצור", "יחידת כמות"].map((h) => head.indexOf(h));
  for (const line of lines.slice(1)) {
    const r = split(line);
    const name = (r[iName] ?? "").trim(), bc = (r[iBc] ?? "").trim();
    if (!/^\d{8,14}$/.test(bc) || !WINE.test(` ${name} `) || NOT.test(name) || /קילוגרם|גרם/.test(r[iUnit] ?? "")) continue;
    const p = products.get(bc) ?? { names: new Map(), country: new Map() };
    p.names.set(name, (p.names.get(name) ?? 0) + 1);
    p.country.set(r[iCountry]?.trim() ?? "", (p.country.get(r[iCountry]?.trim() ?? "") ?? 0) + 1);
    products.set(bc, p);
  }
}
// The branch file: barcode and name per chain (no country: the barcode tells Israel).
if (branchFile) {
  const lines = gunzipSync(readFileSync(branchFile)).toString("utf8").split("\n");
  const head = split(lines[0]);
  const [iBc, iName] = ["barcode", "name"].map((h) => head.indexOf(h));
  for (const line of lines.slice(1)) {
    const r = split(line);
    const name = (r[iName] ?? "").trim(), bc = (r[iBc] ?? "").trim();
    if (!/^\d{8,14}$/.test(bc) || !WINE.test(` ${name} `) || NOT.test(name)) continue;
    const p = products.get(bc) ?? { names: new Map(), country: new Map() };
    p.names.set(name, (p.names.get(name) ?? 0) + 1);
    p.country.set("", (p.country.get("") ?? 0) + 1);
    products.set(bc, p);
  }
}
const most = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])[0][0];

const COUNTRY: Record<string, string> = { "ישראל": "Israel", IL: "Israel", FR: "France", "צרפת": "France", IT: "Italy", "איטליה": "Italy", ES: "Spain", "ספרד": "Spain", HU: "Hungary", "הונגריה": "Hungary", CL: "Chile", "צ'ילה": "Chile", DE: "Germany", "גרמניה": "Germany", AR: "Argentina", "ארגנטינה": "Argentina", PT: "Portugal", "פורטוגל": "Portugal", US: "United States", AU: "Australia", NZ: "New Zealand", ZA: "South Africa", MD: "Moldova", GE: "Georgia" };
// Brands sold under a winery's own name in the list.
const WINERY_AS: Record<string, string> = {
  Yarden: "Golan Heights Winery", Gamla: "Golan Heights Winery", Hermon: "Golan Heights Winery", Carmel: "Carmel (יקבי כרמל)",
  "Galil Mountain": "Galil Mountain Winery (יקב הרי גליל)", Castel: "Domaine du Castel", Tulip: "Tulip Winery", Shiloh: "Shiloh Winery",
  Segal: "Segal's", Vitkin: "Vitkin-ויתקין", Tzora: "Tzora Vineyards", "Odem Mountain": "Odem Mountain (יקב הר אודם)",
  Jezreel: "Jezreel Valley Winery", "Chateau Golan": "Château Golan", Monfort: "Monfort Village", Ephod: "Ephod Winery",
  "Hevron Heights": "Hevron Heights Winery", "Har Bracha": "Har Bracha Winery", Moreli: "Moreli (יקב מורלי)", Mond: "Mond Winery",
};
const latinWineries = WINERIES.map((w) => w[0]).sort((a, b) => b.length - a.length);
const RED = new Set(["cabernet sauvignon", "merlot", "syrah", "shiraz", "cabernet franc", "cabernet", "pinot noir", "malbec", "petit verdot", "petite sirah", "carignan", "zinfandel", "tempranillo", "sangiovese", "grenache", "mourvedre", "nebbiolo", "pinotage", "barbera"]);
const WHITE = new Set(["chardonnay", "sauvignon blanc", "sauvignon", "riesling", "gewurztraminer", "viognier", "semillon", "chenin blanc", "muscat", "emerald riesling", "colombard", "roussanne", "pinot grigio", "pinot gris", "french colombard", "marsanne"]);
const grapeTable = new Matcher([], T.grape);

// One wine per name as the chains write it (one product often has two barcodes).
const groups = new Map<string, { name: string; codes: string[]; country: string }>();
let skipped = 0;
for (const [bc, p] of products) {
  if (d.barcodes[bc] != null) { skipped++; continue; } // already in the list (Open Food Facts)
  let name = most(p.names).replace(/([\u05d0-\u05ea])(\d)/g, "$1 $2").replace(/(\d)([\u05d0-\u05ea])/g, "$1 $2").replace(/\(.*?\)/g, " ").replace(/\d+(\.\d+)?\s*(מ"ל|מל|מ'ל|ליטר)/g, " ").replace(/(^|\s)יין(?=\s|$)/g, " ").replace(/&/g, " ").replace(/(^|\s)(750|מל|מ"ל)(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
  name = name.replace(/\s\S$/, "").trim(); // a letter cut off by the till system ("קברנה ס")
  const rest = norm(name).split(" ").filter((w) => w && !/^\d+$/.test(w) && !["יין", "יבש", "חצי", "אדום", "לבן", "רוזה", "מתוק", "מבעבע", "ורוד", "כשר", "לפסח", "מל"].includes(w));
  if (!rest.length) { skipped++; continue; } // "יין לבן 750 מל": no name to know it by
  const c = [...p.country].filter(([k]) => k).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  const country = COUNTRY[c] ?? COUNTRY[c.toUpperCase()] ?? (bc.startsWith("729") ? "Israel" : "");
  const key = norm(name);
  const g = groups.get(key) ?? { name, codes: [], country };
  g.codes.push(bc);
  groups.set(key, g);
}

let added = 0, ids = new Set<number>(C.id);
const israel = tid("country", "Israel");
for (const g of groups.values()) {
  const h = readHebrew(g.name + " ");
  let latin = h.text.trim();
  const brand = latinWineries.find((w) => new RegExp(`(^|\\s)${w}(\\s|$)`, "i").test(latin));
  const winery = brand ? WINERY_AS[brand] ?? brand : "";
  // The brand stays in the name only when the winery is called otherwise ("Gamla" of Golan Heights Winery).
  if (brand && (!WINERY_AS[brand] || WINERY_AS[brand].startsWith(brand))) latin = latin.replace(new RegExp(`(^|\\s)${brand}(?=\\s|$)`, "i"), " ").trim();
  // Only the words read from Hebrew: not numbers or Latin words the chain wrote itself ("750", "JOYVIN").
  const own = new Set(norm(g.name).split(" "));
  latin = latin.split(/\s+/).filter((w) => w && !/\d/.test(w) && !own.has(norm(w)) && norm(w).length > 1).join(" ");
  const name = latin && norm(latin) !== norm(g.name) ? `${latin} (${g.name})` : g.name;
  const found = [...grapeTable.grapesIn(tokens(latin))];
  const grapes = found.map((x) => T.grape.find((t: string) => norm(t) === x)).filter((x): x is string => !!x)
    .filter((x, i, a) => !a.some((y, j) => j !== i && norm(y).includes(norm(x)) && y.length > x.length)); // "Sauvignon Blanc", not also "Sauvignon"
  let type = h.type ?? "";
  if (/מבעבע|קאווה|פרוסקו|שמפניה|ברוט|למברוסקו/.test(g.name)) type = "Sparkling";
  else if (!type && found.length) type = found.every((x) => RED.has(x)) ? "Red" : found.every((x) => WHITE.has(x) || x === "moscato") ? "White" : "";
  let id = crc32(`super|${g.codes[0]}`) % 800_000_000 + 10_000_000;
  while (ids.has(id)) id++;
  ids.add(id);
  const ctry = g.country ? tid("country", g.country) : tid("country", "");
  const reg = h.region ? tid("region", h.region) : tid("region", "");
  if (h.region && d.regionCountry[reg] == null) d.regionCountry[reg] = g.country === "Israel" ? israel : ctry;
  for (const [k, v] of [["id", id], ["name", name], ["winery", tid("winery", winery)], ["region", reg], ["country", ctry],
    ["type", tid("type", type)], ["grapes", grapes.map((x) => tid("grape", x))], ["food", []], ["abv", null],
    ["body", tid("body", "")], ["acidity", tid("acidity", "")], ["elaborate", tid("elaborate", grapes.length === 1 ? "Varietal/100%" : "")],
    ["vintages", []], ["origin", origin], ["pop", 0], ["q", 0]] as const) C[k].push(v);
  for (const bc of g.codes) d.barcodes[bc] = id;
  added++;
}
// The weekly job (--more): a week brings a few new wines; hundreds at once means a price file changed its
// form or the filter let something through, so nothing is added and a person looks first.
const MAX_ADD = Number(process.env.MAX_ADD || 300);
if (more && added > MAX_ADD) {
  console.log(`${added} new wines is more than ${MAX_ADD}: nothing added. Check the files, then run with MAX_ADD=${added}.`);
  process.exit(0);
}
d.count = C.id.length;
writeFileSync(P, JSON.stringify(d));
console.log(`products ${products.size}; added ${added} wines; skipped ${skipped} (barcode already in the list, or no name)`);
