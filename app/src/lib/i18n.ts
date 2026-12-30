import { createElement, Fragment, type ReactNode } from "react";
// The app's languages. The English text is the key: tr("Save tasting") looks it up in the chosen
// language's dictionary (src/i18n/*.ts) and falls back to the English. {name} marks a value to fill in.
// Wine names, wineries and regions are never translated: they stay as on the label.
export type Lang = "en" | "he" | "es" | "fr";
export const LANGS: { v: Lang; label: string }[] = [
  { v: "en", label: "English" }, { v: "he", label: "עברית" }, { v: "es", label: "Español" }, { v: "fr", label: "Français" },
];
const LOCALE: Record<Lang, string> = { en: "en-GB", he: "he-IL", es: "es-ES", fr: "fr-FR" };

let lang: Lang = "en";
let dict: Record<string, string> = {};

/** The saved choice, else the phone's language when we have it, else English. */
export function savedLang(): Lang {
  try {
    const v = localStorage.getItem("lang") as Lang | null;
    if (v && LANGS.some((l) => l.v === v)) return v;
  } catch { /* storage not allowed here */ }
  const nav = (typeof navigator !== "undefined" ? navigator.language : "en").slice(0, 2).toLowerCase();
  return nav === "he" || nav === "iw" ? "he" : nav === "es" ? "es" : nav === "fr" ? "fr" : "en";
}

/** Loads a language's dictionary and makes it current (the search worker calls it too). */
export async function loadLang(l: Lang) {
  lang = l;
  dict = l === "en" ? {} : (await LOADERS[l]()).default;
}
const LOADERS: Record<Exclude<Lang, "en">, () => Promise<{ default: Record<string, string> }>> = {
  he: () => import("../i18n/he"), es: () => import("../i18n/es"), fr: () => import("../i18n/fr"),
};

/** Start-up: the saved language, its dictionary, and the page's direction (Hebrew reads right to left). */
export async function startLang() {
  await loadLang(savedLang());
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  // The install sheet in the same language (built files only; see vite.config.ts).
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (link && lang !== "en") link.href = link.href.replace(/manifest\.webmanifest$/, `manifest-${lang}.webmanifest`);
}

export function setLang(l: Lang) {
  try { localStorage.setItem("lang", l); } catch { /* storage not allowed here */ }
  location.reload(); // every screen is drawn again in the new language
}

export const currentLang = () => lang;
export const locale = () => LOCALE[lang];
export const isRtl = () => lang === "he";
/** Keeps a left-to-right bit (a temperature like "16–18 °C") in order inside Hebrew text. */
export const ltr = (s: string) => (lang === "he" ? `\u2066${s}\u2069` : s);

/** Marks an English text to translate later, where it is stored (a label in a list): tr() shows it. */
export const tk = <T extends string>(text: T): T => text;

export function tr(text: string, vars?: Record<string, string | number>): string {
  let s = dict[text] ?? (lang === "he" ? HE_GRAPES[text] : STYLE_NAMES[lang]?.[text]) ?? text;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** One or many: tr("1 wine") / tr("{n} wines"). */
/** "1 wine" / "{n} wines", with the number written the language's way ("100.646 vinos"). */
export function plural(n: number, one: string, many: string): string {
  return n === 1 ? tr(one, { n: num(n) }) : tr(many, { n: num(n) });
}

/** A number the language's way: 3.5 → "3,5" in Spanish and French. */
export const num = (n: number, digits = 0) =>
  n.toLocaleString(LOCALE[lang], { minimumFractionDigits: digits, maximumFractionDigits: Math.max(digits, 1) });

/** Alcohol and other percentages: "12.5%", "12,5 %". */
export const pct = (n: number) => new Intl.NumberFormat(LOCALE[lang], { style: "percent", maximumFractionDigits: 1 }).format(n / 100);

/** Sorts names the language's way (accents, Hebrew letters). */
export const compare = (a: string, b: string) => a.localeCompare(b, LOCALE[lang]);

/** A date in the language's own way, e.g. "Tue 22 Dec". */
export function fmtDate(d: Date | string, opts: Intl.DateTimeFormatOptions) {
  return (typeof d === "string" ? new Date(d) : d).toLocaleDateString(LOCALE[lang], opts);
}

// The wine list's countries (in English) and their ISO codes, so the phone can name them in the language.
export const ISO: Record<string, string> = {
  Ireland: "IE", Norway: "NO", Finland: "FI", Iceland: "IS", Estonia: "EE", Latvia: "LV", Lithuania: "LT", Singapore: "SG", "Hong Kong": "HK",
  "South Korea": "KR", Taiwan: "TW", Philippines: "PH", Vietnam: "VN", "United Arab Emirates": "AE", "Costa Rica": "CR", Panama: "PA",
  Nigeria: "NG", Kenya: "KE", Egypt: "EG",
  Brazil: "BR", Portugal: "PT", Chile: "CL", Uruguay: "UY", Italy: "IT", Argentina: "AR", "United States": "US", France: "FR",
  Australia: "AU", Bulgaria: "BG", Spain: "ES", Austria: "AT", Japan: "JP", Croatia: "HR", Germany: "DE", "South Africa": "ZA",
  Hungary: "HU", Poland: "PL", Romania: "RO", Denmark: "DK", Mexico: "MX", "New Zealand": "NZ", Syria: "SY", Netherlands: "NL",
  Serbia: "RS", "United Kingdom": "GB", Myanmar: "MM", Belarus: "BY", Russia: "RU", Cyprus: "CY", Greece: "GR", Israel: "IL",
  Turkey: "TR", Lebanon: "LB", Belgium: "BE", Bolivia: "BO", Moldova: "MD", Ukraine: "UA", "Czech Republic": "CZ", Sweden: "SE",
  Canada: "CA", China: "CN", Georgia: "GE", Morocco: "MA", Slovenia: "SI", Switzerland: "CH", "North Macedonia": "MK",
  Montenegro: "ME", India: "IN", Peru: "PE", Armenia: "AM", Malta: "MT", Tunisia: "TN", Liechtenstein: "LI", Azerbaijan: "AZ",
  "San Marino": "SM", Luxembourg: "LU", Slovakia: "SK", Thailand: "TH", Albania: "AL", Jordan: "JO", Colombia: "CO",
};
let names: Intl.DisplayNames | null = null;
// Two-letter codes that are not countries (groups, test codes)
const NOT_COUNTRIES = new Set(["EU", "EZ", "UN", "QO", "XA", "XB", "ZZ", "AQ", "BV", "HM", "UM", "TF", "IO", "CP", "DG", "EA", "IC", "TA", "AC", "CQ"]);
let world: string[] | null = null;
/** Every country in the world, in English as stored (the list's own names where it has them, e.g.
 *  "Czech Republic"), each one shown in the chosen language by countryName. */
export function allCountries(): string[] {
  if (world) return world;
  const byCode = new Map(Object.entries(ISO).map(([name, code]) => [code, name]));
  const en = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
  const out: string[] = [];
  for (let i = 0; i < 26 * 26; i++) {
    const code = String.fromCharCode(65 + Math.floor(i / 26), 65 + (i % 26));
    if (NOT_COUNTRIES.has(code)) continue;
    let name: string | undefined;
    try { name = en.of(code); } catch { continue; }
    if (!name || name === code) continue;
    const ours = byCode.get(code) ?? ({ CD: "DR Congo", CG: "Congo" } as Record<string, string>)[code] ?? name.replace(/ \(.*\)$/, "").replace(/ SAR China$/, "");
    if (!ISO[ours]) ISO[ours] = code; // so countryName can say it in Hebrew, Spanish, French
    out.push(ours);
  }
  return (world = [...new Set(out)]);
}
/** A country (stored in English) in the chosen language; unknown names are shown as they are. */
export function countryName(country: string | undefined | null): string {
  if (!country) return "";
  if (lang === "en" || !ISO[country]) return country;
  try {
    names ??= new Intl.DisplayNames([LOCALE[lang]], { type: "region" });
    return names.of(ISO[country]) ?? country;
  } catch { return country; }
}

// Wine styles that grape-name sentences use, in Spanish and French (grape names stay as they are).
const STYLE_NAMES: Record<string, Record<string, string>> = {
  es: { "Sparkling wine": "Vino espumoso", Sherry: "Jerez", Port: "Oporto" },
  fr: { "Sparkling wine": "Vin effervescent", Sherry: "Xérès", Port: "Porto" },
};

// Grape names in Hebrew (other languages write them as the list does). The list's own spellings,
// including its "Syrah/Shiraz" pairs.
const HE_GRAPES: Record<string, string> = {
  "Cabernet Sauvignon": "קברנה סוביניון",
  "Chardonnay": "שרדונה",
  "Pinot Noir": "פינו נואר",
  "Syrah/Shiraz": "שיראז",
  "Syrah": "סירה",
  "Shiraz": "שיראז",
  "Merlot": "מרלו",
  "Cabernet Franc": "קברנה פרנק",
  "Sauvignon Blanc": "סוביניון בלאן",
  "Riesling": "ריסלינג",
  "Grenache": "גרנאש",
  "Garnacha": "גרנאש",
  "Sangiovese": "סנג׳ובזה",
  "Tempranillo": "טמפרניו",
  "Malbec": "מלבק",
  "Touriga Nacional": "טוריגה נסיונל",
  "Touriga Franca": "טוריגה פרנקה",
  "Nebbiolo": "נביולו",
  "Zinfandel": "זינפנדל",
  "Primitivo": "פרימיטיבו",
  "Glera/Prosecco": "גלרה (פרוסקו)",
  "Viognier": "ויונייה",
  "Corvina": "קורבינה",
  "Chenin Blanc": "שנן בלאן",
  "Carmenère": "קרמנר",
  "Carmenere": "קרמנר",
  "Carménère": "קרמנר",
  "Sémillon": "סמיון",
  "Barbera": "ברברה",
  "Rondinella": "רונדינלה",
  "Gewürztraminer": "גוורצטרמינר",
  "Gewurztraminer": "גוורצטרמינר",
  "Mourvedre": "מורבדר",
  "Mourvèdre": "מורבדר",
  "Pinot Grigio": "פינו גריג׳ו",
  "Pinot Gris": "פינו גרי",
  "Grauburgunder": "פינו גרי",
  "Petit Verdot": "פטי ורדו",
  "Spätburgunder": "פינו נואר",
  "Pinot Nero": "פינו נואר",
  "Montepulciano": "מונטפולצ׳יאנו",
  "Gamay Noir": "גמה",
  "Gamay": "גמה",
  "Pinot Blanc": "פינו בלאן",
  "Weissburgunder": "פינו בלאן",
  "Tinta Roriz": "טמפרניו",
  "Aragonez": "טמפרניו",
  "Carignan/Cariñena": "קריניאן",
  "Carignan": "קריניאן",
  "Roussanne": "רוסאן",
  "Muscat/Moscato": "מוסקט",
  "Muscat": "מוסקט",
  "Moscato": "מוסקטו",
  "Muscat Blanc": "מוסקט לבן",
  "Grüner Veltliner": "גרונר וולטלינר",
  "Petite Sirah": "פטיט סירה",
  "Petit Sirah": "פטיט סירה",
  "Nero d'Avola": "נרו ד׳אבולה",
  "Pinotage": "פינוטאז׳",
  "Negroamaro": "נגרואמרו",
  "Zweigelt": "צוויגלט",
  "Macabeo": "מקבאו",
  "Alicante Bouschet": "אליקנטה בושה",
  "Trebbiano": "טרביאנו",
  "Malvasia": "מלוואזיה",
  "Tannat": "טנאט",
  "Cinsault": "סינסו",
  "Dolcetto": "דולצ׳טו",
  "Pinot Meunier": "פינו מונייה",
  "Garganega": "גרגנגה",
  "Cortese": "קורטזה",
  "Verdejo": "ורדחו",
  "Vermentino": "ורמנטינו",
  "Grenache Blanc": "גרנאש בלאן",
  "Albariño": "אלבריניו",
  "Alvarinho": "אלבריניו",
  "Aglianico": "אליאניקו",
  "Lambrusco": "למברוסקו",
  "Colombard": "קולומבר",
  "Emerald Riesling": "אמרלד ריסלינג",
  "Marselan": "מרסלן",
  "Argaman": "ארגמן",
  "Tinto Cão": "טינטו קאו",
  "Sparkling wine": "יין מבעבע",
  "Rosé": "רוזה",
  "Prosecco": "פרוסקו",
  "Port": "פורט",
  "Oaked Chardonnay": "שרדונה מיושן בעץ",
  "Champagne": "שמפאן",
  "Cava": "קאווה",
  "Crémant": "קרמן",
  "Sauternes": "סוטרן",
  "Sherry": "שרי",
  "Madeira": "מדירה",
  "Assyrtiko": "אסירטיקו",
  "Marawi": "מרוואי",
  "Dabouki": "דבוקי",
  "Hamdani": "חמדאני",
  "Jandali": "ג׳נדלי",
  "Bittuni": "ביתוני",
};
// The best-known wine regions in Hebrew (others stay as the list writes them).
const HE_REGIONS: Record<string, string> = {
  "Mendoza": "מנדוסה",
  "Bourgogne": "בורגונדי",
  "Burgundy": "בורגונדי",
  "California": "קליפורניה",
  "Napa Valley": "עמק נאפה",
  "Champagne": "שמפאן",
  "Toscana": "טוסקנה",
  "Tuscany": "טוסקנה",
  "Rioja": "ריוחה",
  "Douro": "דורו",
  "Central Valley (CL)": "העמק המרכזי",
  "Veneto": "ונטו",
  "Piemonte": "פיימונטה",
  "Bordeaux": "בורדו",
  "Alsace": "אלזס",
  "Stellenbosch": "סטלנבוש",
  "Pfalz": "פפאלץ",
  "Serra Gaúcha": "סרה גאוצ׳ה",
  "Mosel": "מוזל",
  "Western Cape": "הכף המערבי",
  "Puglia": "פוליה",
  "Sonoma County": "מחוז סונומה",
  "Terre Siciliane": "סיציליה",
  "Marlborough": "מרלבורו",
  "Colchagua Valley": "עמק קולצ׳גואה",
  "Maipo Valley": "עמק מאיפו",
  "Alentejano": "אלנטז׳ו",
  "Alentejo": "אלנטז׳ו",
  "Porto": "פורטו",
  "Friuli-Venezia Giulia": "פריולי",
  "Barolo": "ברולו",
  "Languedoc-Roussillon": "לנגדוק־רוסיון",
  "Languedoc": "לנגדוק",
  "Ribera del Duero": "ריברה דל דוארו",
  "Barossa Valley": "עמק ברוסה",
  "Rheinhessen": "ריינהסן",
  "Baden": "באדן",
  "Südtirol-Alto Adige": "אלטו אדיג׳ה",
  "Burgenland": "בורגנלנד",
  "Russian River Valley": "עמק הנהר הרוסי",
  "Côte de Beaune": "קוט דה בון",
  "Columbia Valley": "עמק קולומביה",
  "Lisboa": "ליסבון",
  "South Eastern Australia": "דרום־מזרח אוסטרליה",
  "Paso Robles": "פאסו רובלס",
  "Chianti": "קיאנטי",
  "South Australia": "דרום אוסטרליה",
  "Langhe": "לנגה",
  "Maule Valley": "עמק מאולה",
  "Châteauneuf-du-Pape": "שאטונף־דו־פאפ",
  "Rheingau": "ריינגאו",
  "Central Coast": "החוף המרכזי",
  "Sancerre": "סנסר",
  "Southern Rhône": "דרום הרון",
  "Prosecco": "פרוסקו",
  "Saint-Émilion Grand Cru": "סנט־אמיליון גראן קרו",
  "Saint-Émilion": "סנט־אמיליון",
  "Chablis": "שאבלי",
  "Willamette Valley": "עמק וילמט",
  "McLaren Vale": "מקלארן וייל",
  "Côtes-du-Rhône": "קוט דו רון",
  "Rapel Valley": "עמק רפל",
  "Chianti Classico": "קיאנטי קלאסיקו",
  "Catalunya": "קטלוניה",
  "Cava": "קאווה",
  "Pays d'Oc": "פיי ד׳וק",
  "Dão": "דאו",
  "Niederösterreich": "אוסטריה התחתית",
  "Emilia-Romagna": "אמיליה־רומאניה",
  "Valpolicella": "ולפוליצ׳לה",
  "Meursault": "מרסו",
  "Côtes de Provence": "קוט דה פרובנס",
  "Brunello di Montalcino": "ברונלו די מונטלצ׳ינו",
  "Abruzzo": "אברוצו",
  "Salento": "סלנטו",
  "Okanagan Valley": "עמק אוקנגן",
  "Vinho Verde": "וינו ורדה",
  "Navarra": "נווארה",
  "Sonoma Coast": "חוף סונומה",
  "Castilla y León": "קסטיליה ולאון",
  "Rhone Valley": "עמק הרון",
  "Sicilia": "סיציליה",
  "Margaret River": "מרגרט ריבר",
  "Pessac-Léognan": "פסאק־לאוניאן",
  "Haut-Médoc": "או־מדוק",
  "Priorat": "פריוראט",
  "Loire Valley": "עמק הלואר",
  "Médoc": "מדוק",
  "Côte de Nuits": "קוט דה נווי",
  "Los Carneros": "קרנרוס",
  "Niagara Peninsula": "חצי האי ניאגרה",
  "Paarl": "פארל",
  "Yarra Valley": "עמק יארה",
  "Lombardia": "לומברדיה",
  "Margaux": "מרגו",
  "Campania": "קמפניה",
  "Curico Valley": "עמק קוריקו",
  "Nahe": "נאה",
  "Montepulciano d'Abruzzo": "מונטפולצ׳יאנו ד׳אברוצו",
  "Valencia": "ולנסיה",
  "Bordeaux Supérieur": "בורדו סופרייר",
  "Rueda": "רואדה",
  "Trentino-Alto Adige": "טרנטינו־אלטו אדיג׳ה",
  "Rías Baixas": "ריאס באישס",
  "Kakheti": "קאחתי",
  "Provence": "פרובנס",
  "Casablanca Valley": "עמק קזבלנקה",
  "Bandol": "בנדול",
  "Hawke's Bay": "הוקס ביי",
  "Penedès": "פנדס",
  "Umbria": "אומבריה",
  "Amarone della Valpolicella": "אמרונה דלה ולפוליצ׳לה",
  "Amarone della Valpolicella Classico": "אמרונה דלה ולפוליצ׳לה קלאסיקו",
  "San Juan": "סן חואן",
  "Verona": "ורונה",
  "Saint-Estèphe": "סנט־אסטף",
  "Gevrey-Chambertin": "ז׳ברה־שמברטן",
  "Gigondas": "ז׳יגונדס",
  "Toro": "טורו",
  "Marche": "מרקה",
  "Trentino": "טרנטינו",
  "Barbaresco": "ברברסקו",
  "Galilee": "הגליל",
  "Upper Galilee": "הגליל העליון",
  "Golan Heights": "רמת הגולן",
  "Judean Hills": "הרי יהודה",
  "Shomron": "שומרון",
  "Samson": "שמשון",
  "Negev": "הנגב",
  "Franken": "פרנקן",
  "Saumur": "סומיר",
  "Hunter Valley": "עמק האנטר",
  "La Mancha": "לה מנצ׳ה",
  "Pomerol": "פומרול",
  "Saint-Julien": "סן־ז׳וליאן",
  "Saint-Julien (Grand Cru Classé)": "סן־ז׳וליאן",
  "Lalande-de-Pomerol": "לאלנד־דה־פומרול",
  "Pouilly-Fumé": "פויי־פומה",
  "Vouvray": "וובריי",
  "Muscadet": "מוסקדה",
  "Côte-Rôtie": "קוט־רוטי",
  "Hermitage": "ארמיטאז׳",
  "Crozes-Hermitage": "קרוז־ארמיטאז׳",
  "Pommard": "פומאר",
  "Volnay": "וולניי",
  "Puligny-Montrachet": "פוליני־מונטרשה",
  "Chassagne-Montrachet": "שסאן־מונטרשה",
  "Nuits-Saint-Georges": "נווי־סן־ז׳ורז׳",
  "Vosne-Romanée": "וון־רומנה",
  "Morey-Saint-Denis": "מורה־סן־דני",
  "Chambolle-Musigny": "שמבול־מוזיני",
  "Pouilly-Fuissé": "פויי־פואיסה",
  "Mâcon": "מאקון",
  "Pauillac": "פויאק",
  "Beaujolais": "בוז׳ולה",
  "Jerez": "חרס",
  "Sauternes": "סוטרן",
  "Montalcino": "מונטלצ׳ינו",
  "Bolgheri": "בולגרי",
  "Etna": "אטנה",
  "Lujan de Cuyo": "לוחאן דה קויו",
  "Uco Valley": "עמק אוקו",
  "Setúbal": "סטובל",
  "Fino Sherry": "שרי פינו",
};
/** A region's name in the chosen language: in Hebrew when known, else as written. */
export function regionName(r: string | undefined | null): string {
  if (!r) return "";
  return lang === "he" ? HE_REGIONS[r] ?? r : r;
}
/** A grape's name in the chosen language: in Hebrew when known, else as written. */
export function grapeName(g: string): string {
  if (lang !== "he" || !g) return g;
  return HE_GRAPES[g] ?? HE_GRAPES[g.split("/")[0]] ?? g;
}
/** Several grapes, each in the chosen language. */
export const grapeNames = (gs: string[] | undefined, n = 2, sep = ", ") => (gs ?? []).slice(0, n).map(grapeName).join(sep);

/** tr() for a sentence with parts in markup: "{a} moves to {b}" with a and b as React nodes. */
export function trNodes(text: string, nodes: Record<string, ReactNode>): ReactNode[] {
  return (dict[text] ?? text).split(/\{(\w+)\}/).map((part, i) => (i % 2 ? createElement(Fragment, { key: i }, nodes[part] ?? `{${part}}`) : part));
}

/** Prices: one currency for the whole cellar, chosen in Settings, first guessed from the language. */
export const CURRENCIES = ["ILS", "EUR", "USD", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];
export function currency(): Currency {
  try {
    const c = localStorage.getItem("currency");
    if (c && (CURRENCIES as readonly string[]).includes(c)) return c as Currency;
  } catch { /* storage not allowed here */ }
  return lang === "he" ? "ILS" : lang === "en" ? "USD" : "EUR";
}
/** When the currency was last chosen on this device; null while it is only guessed from the language. */
export function currencyAt(): string | null {
  try { return localStorage.getItem("currencyAt"); } catch { return null; }
}
/** Chosen here (Settings): saved with the time, and synced to the account (sync.ts listens). */
export function setCurrency(c: Currency, at = new Date().toISOString(), fromAccount = false) {
  try { localStorage.setItem("currency", c); localStorage.setItem("currencyAt", at); } catch { /* storage not allowed here */ }
  window.dispatchEvent(new CustomEvent(fromAccount ? "cepage:prefs-from-account" : "cepage:prefs-changed"));
}
/** "₪89", "89 €", "$89.50". */
export const money = (n: number, c: Currency = currency()) =>
  new Intl.NumberFormat(LOCALE[lang], { style: "currency", currency: c, currencyDisplay: "narrowSymbol", maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
/** Just the sign: "₪", "€". */
export const currencySign = (c: Currency = currency()) =>
  new Intl.NumberFormat(LOCALE[lang], { style: "currency", currency: c, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? c;

