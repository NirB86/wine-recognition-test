// Hebrew names for grapes, regions, Israeli wineries and wine colours, so a search typed in Hebrew
// ("קברנה גליל", "ריוחה", "ברקן מרלו") finds wines in the wine list, whose names are in Latin letters.
// Each row: the name as the wine list writes it, then the usual Hebrew spellings (most common first).
// Rows are in order of how common they are in the wine list: a half-typed word picks the first match.
import { norm } from "./normalize";

const GRAPES: string[][] = [
  ["Cabernet Sauvignon", "קברנה סוביניון", "קברנה סוויניון", "קברנה סובניון"],
  ["Chardonnay", "שרדונה", "שארדונה"],
  ["Merlot", "מרלו"],
  ["Pinot Noir", "פינו נואר"],
  ["Syrah", "סירה", "סירא"],
  ["Shiraz", "שיראז", "שירז"],
  ["Cabernet Franc", "קברנה פרנק"],
  ["Cabernet", "קברנה"],
  ["Grenache", "גרנאש", "גרנש"],
  ["Sauvignon Blanc", "סוביניון בלאן", "סוויניון בלאן", "סוביניון בלנק", "סובניון בלאן"],
  ["Sauvignon", "סוביניון", "סוויניון"],
  ["Riesling", "ריסלינג"],
  ["Malbec", "מלבק"],
  ["Sangiovese", "סנג'ובזה", "סנגיובזה", "סנג׳ובזה", "סנג'ובזה"],
  ["Tempranillo", "טמפרניו", "טמפרנילו", "טמפרנייו"],
  ["Touriga Nacional", "טוריגה נסיונל", "טוריגה נסיונאל"],
  ["Mourvedre", "מורבדר", "מורוודר", "מורבדרה"],
  ["Petit Verdot", "פטי ורדו", "פטיט ורדו"],
  ["Nebbiolo", "נביולו"],
  ["Corvina", "קורבינה"],
  ["Viognier", "ויונייה", "ויוניה", "ויונייר"],
  ["Zinfandel", "זינפנדל"],
  ["Prosecco", "פרוסקו"],
  ["Glera", "גלרה"],
  ["Carmenere", "קרמנר", "קרמנרה", "כרמנר"],
  ["Semillon", "סמיון", "סמיליון", "סמיאון"],
  ["Chenin Blanc", "שנין בלאן", "שנן בלאן"],
  ["Barbera", "ברברה"],
  ["Garnacha", "גרנאצ'ה", "גרנאצה", "גרנאצ׳ה"],
  ["Carignan", "קריניאן", "קרינייאן", "קריניין"],
  ["Cinsault", "סינסו", "סנסו"],
  ["Pinot Meunier", "פינו מונייה"],
  ["Gewurztraminer", "גוורצטרמינר", "גוורצטרמינר", "גוורץ"],
  ["Pinot Blanc", "פינו בלאן"],
  ["Pinot Grigio", "פינו גריג'ו", "פינו גריגיו", "פינו גריג׳ו"],
  ["Pinot Gris", "פינו גרי", "פינו גרייס"],
  ["Pinot", "פינו"],
  ["Primitivo", "פרימיטיבו"],
  ["Montepulciano", "מונטפולצ'יאנו", "מונטפולציאנו", "מונטפולצ׳יאנו"],
  ["Gamay", "גמה", "גאמה"],
  ["Petite Sirah", "פטיט סירה"],
  ["Roussanne", "רוסאן"],
  ["Alicante Bouschet", "אליקנטה בושה", "אליקנטה"],
  ["Moscato", "מוסקטו"],
  ["Muscat", "מוסקט", "מוסקאט"],
  ["Gruner Veltliner", "גרונר ולטלינר", "גרינר ולטלינר"],
  ["Tannat", "טנאט"],
  ["Nero d'Avola", "נרו ד'אבולה", "נרו דאבולה", "נרו ד׳אבולה"],
  ["Pinotage", "פינוטאז'", "פינוטאז", "פינוטאז׳"],
  ["Macabeo", "מקבאו"],
  ["Trebbiano", "טרביאנו"],
  ["Zweigelt", "צוויגלט"],
  ["Malvasia", "מלבזיה", "מלוואזיה"],
  ["Negroamaro", "נגרואמרו"],
  ["Grenache Blanc", "גרנאש בלאן"],
  ["Garganega", "גרגנגה"],
  ["Dolcetto", "דולצ'טו", "דולצטו"],
  ["Vermentino", "ורמנטינו"],
  ["Cortese", "קורטזה"],
  ["Verdejo", "ורדחו", "ורדכו"],
  ["Marsanne", "מרסאן"],
  ["Xarel-lo", "שרלו", "צ'רלו"],
  ["Albarino", "אלבריניו", "אלבריניו"],
  ["Alvarinho", "אלווריניו"],
  ["Aglianico", "אליאניקו", "אגליאניקו"],
  ["Monastrell", "מונסטרל"],
  ["Blaufrankisch", "בלאופרנקיש"],
  ["Graciano", "גרסיאנו"],
  ["Lambrusco", "למברוסקו"],
  ["Silvaner", "סילבנר"],
  ["Verdelho", "ורדלו"],
  ["Lagrein", "לגריין"],
  ["Viura", "ויורה"],
  ["Chasselas", "שאסלה"],
  ["Aligote", "אליגוטה"],
  ["Fiano", "פיאנו"],
  ["Mencia", "מנסיה"],
  ["Bonarda", "בונרדה"],
  ["Muller-Thurgau", "מילר טורגאו", "מולר טורגאו"],
  ["Palomino", "פלומינו"],
  ["Arneis", "ארנייס"],
  ["Saperavi", "ספרווי", "סאפרווי"],
  ["Colombard", "קולומבר", "קולומברד"],
  ["Torrontes", "טורונטס"],
  ["Marselan", "מרסלאן", "מרסלן"],
  ["Argaman", "ארגמן"],
  ["Petit Manseng", "פטי מנסנג"],
  ["Tinta Roriz", "טינטה רוריז"],
  ["Touriga Franca", "טוריגה פרנקה"],
  ["Spatburgunder", "שפטבורגונדר"],
  ["Dabouki", "דבוקי"],
  ["Marawi", "מרואה", "מראווי"],
  ["Jandali", "ג'נדלי", "חמדאני"],
];

const REGIONS: string[][] = [
  // Israel
  ["Galilee", "גליל", "הגליל"],
  ["Upper Galilee", "גליל עליון", "הגליל העליון"],
  ["Lower Galilee", "גליל תחתון", "הגליל התחתון"],
  ["Golan Heights", "רמת הגולן", "גולן", "הגולן"],
  ["Judean Hills", "הרי יהודה", "יהודה"],
  ["Jerusalem", "ירושלים"],
  ["Mount Carmel", "הר הכרמל"],
  ["Negev", "נגב", "הנגב"],
  ["Samaria", "שומרון", "השומרון"],
  ["Sharon", "שרון", "השרון"],
  // France
  ["Bourgogne", "בורגון", "בורגונדי", "בורגונייה"],
  ["Champagne", "שמפניה", "שמפאן", "שאמפאן"],
  ["Bordeaux", "בורדו"],
  ["Alsace", "אלזס"],
  ["Languedoc", "לנגדוק", "לאנגדוק"],
  ["Cotes du Rhone", "קוט דו רון"],
  ["Rhone", "רון"],
  ["Chateauneuf-du-Pape", "שאטונף דו פאפ", "שאטונף"],
  ["Provence", "פרובאנס", "פרובנס"],
  ["Loire", "לואר"],
  ["Chablis", "שאבלי"],
  ["Sancerre", "סנסר"],
  ["Medoc", "מדוק"],
  ["Haut-Medoc", "או מדוק"],
  ["Margaux", "מרגו"],
  ["Saint-Emilion", "סנט אמיליון", "סנט-אמיליון", "סן אמיליון"],
  ["Pomerol", "פומרול"],
  ["Pauillac", "פויאק"],
  ["Saint-Julien", "סן ז'וליאן", "סן ז׳וליאן"],
  ["Saint-Estephe", "סנט אסטף"],
  ["Pessac-Leognan", "פסאק לאוניאן"],
  ["Sauternes", "סוטרן"],
  ["Meursault", "מרסו"],
  ["Pouilly-Fuisse", "פויי פואסה"],
  ["Pouilly-Fume", "פויי פומה"],
  ["Beaujolais", "בוז'ולה", "בוז׳ולה", "בוזולה"],
  ["Gevrey-Chambertin", "ז'ברה שמברטן"],
  ["Cote de Beaune", "קוט דה בון"],
  ["Cote de Nuits", "קוט דה ני"],
  ["Gigondas", "ז'יגונדס", "ז׳יגונדס"],
  ["Bandol", "בנדול"],
  ["Cahors", "קאהור"],
  ["Saumur", "סומור"],
  ["Vouvray", "וובריי"],
  ["Muscadet", "מוסקדה"],
  ["Pays d'Oc", "פיי דוק"],
  // Italy
  ["Toscana", "טוסקנה"],
  ["Veneto", "ונטו"],
  ["Piemonte", "פיימונטה", "פיימונט"],
  ["Chianti Classico", "קיאנטי קלאסיקו"],
  ["Chianti", "קיאנטי"],
  ["Barolo", "ברולו"],
  ["Barbaresco", "ברברסקו"],
  ["Brunello di Montalcino", "ברונלו די מונטלצ'ינו", "ברונלו"],
  ["Montalcino", "מונטלצ'ינו", "מונטלצינו"],
  ["Amarone", "אמרונה"],
  ["Valpolicella", "ולפוליצ'לה", "ולפוליצלה"],
  ["Sicilia", "סיציליה"],
  ["Puglia", "פוליה", "אפוליה"],
  ["Abruzzo", "אברוצו"],
  ["Langhe", "לאנגה", "לנגה"],
  ["Bolgheri", "בולגרי"],
  ["Soave", "סואבה"],
  ["Asti", "אסטי"],
  ["Friuli", "פריולי"],
  ["Alto Adige", "אלטו אדיג'ה", "אלטו אדיגה"],
  ["Trentino", "טרנטינו"],
  ["Campania", "קמפניה"],
  ["Sardegna", "סרדיניה"],
  ["Valdobbiadene", "ולדוביאדנה"],
  ["Franciacorta", "פרנצ'אקורטה", "פרנצאקורטה"],
  ["Etna", "אטנה"],
  ["Gavi", "גאווי", "גאבי"],
  ["Salento", "סלנטו"],
  ["Umbria", "אומבריה"],
  ["Lombardia", "לומברדיה"],
  ["Verona", "ורונה"],
  // Spain
  ["Rioja", "ריוחה", "ריוחא", "ריוכה"],
  ["Ribera del Duero", "ריברה דל דואירו", "ריברה דל דוארו"],
  ["Priorat", "פריוראט", "פריורט"],
  ["Rueda", "רואדה"],
  ["Rias Baixas", "ריאס באישס", "ריאס בייחס"],
  ["Cava", "קאווה", "קאבה"],
  ["Navarra", "נבארה", "נווארה"],
  ["Penedes", "פנדס"],
  ["Toro", "טורו"],
  ["Jerez", "חרס", "שרי"],
  ["La Mancha", "למנצ'ה", "לה מנצ'ה"],
  ["Catalunya", "קטלוניה"],
  // Portugal
  ["Douro", "דורו"],
  ["Porto", "פורטו", "פורט"],
  ["Alentejo", "אלנטז'ו", "אלנטחו", "אלנטז׳ו"],
  ["Dao", "דאו"],
  ["Vinho Verde", "וינו ורדה"],
  ["Lisboa", "ליסבון", "ליסבואה"],
  ["Bairrada", "ביירדה"],
  ["Madeira", "מדירה"],
  // Germany, Austria, Hungary, Georgia
  ["Mosel", "מוזל"],
  ["Rheingau", "ריינגאו"],
  ["Rheinhessen", "ריינהסן"],
  ["Pfalz", "פפאלץ"],
  ["Baden", "באדן"],
  ["Nahe", "נאהה"],
  ["Franken", "פרנקן"],
  ["Wachau", "וכאו"],
  ["Burgenland", "בורגנלנד"],
  ["Tokaj", "טוקאי"],
  ["Kakheti", "קאחתי"],
  // Americas
  ["California", "קליפורניה"],
  ["Napa Valley", "עמק נאפה", "נאפה"],
  ["Sonoma", "סונומה"],
  ["Oregon", "אורגון"],
  ["Washington", "וושינגטון"],
  ["Willamette Valley", "עמק וילמט"],
  ["Paso Robles", "פאסו רובלס"],
  ["Russian River", "רשן ריבר"],
  ["Finger Lakes", "פינגר לייקס"],
  ["Santa Barbara", "סנטה ברברה"],
  ["Mendoza", "מנדוסה", "מנדוזה"],
  ["Salta", "סלטה"],
  ["Patagonia", "פטגוניה"],
  ["Lujan de Cuyo", "לוחאן דה קויו"],
  ["Maipo", "מאיפו", "עמק מאיפו"],
  ["Colchagua", "קולצ'גואה", "קולצגואה"],
  ["Casablanca", "קזבלנקה"],
  ["Central Valley", "עמק מרכזי", "העמק המרכזי"],
  ["Maule", "מאולה"],
  // Australia, New Zealand, South Africa
  ["Barossa", "ברוסה", "בארוסה"],
  ["McLaren Vale", "מקלארן וייל"],
  ["Margaret River", "מרגרט ריבר"],
  ["Yarra Valley", "עמק יארה"],
  ["Hunter Valley", "עמק האנטר"],
  ["Coonawarra", "קונוורה"],
  ["Marlborough", "מרלבורו", "מרלבורו"],
  ["Hawke's Bay", "הוקס ביי"],
  ["Central Otago", "סנטרל אוטאגו", "אוטאגו"],
  ["Stellenbosch", "סטלנבוש"],
  ["Western Cape", "הכף המערבי"],
  ["Paarl", "פארל"],
  ["Swartland", "סוורטלנד"],
];

/** Israeli wineries (and the brands people know them by), as the wine list writes them. */
export const WINERIES: string[][] = [
  ["Yarden", "ירדן"],
  ["Gamla", "גמלא"],
  ["Hermon", "חרמון", "הר חרמון"],
  ["Barkan", "ברקן"],
  ["Dalton", "דלתון", "דלטון"],
  ["Recanati", "רקנאטי", "רקאנטי"],
  ["Tishbi", "תשבי"],
  ["Galil Mountain", "הרי גליל"],
  ["Benhaim", "בן חיים"],
  ["Yatir", "יתיר"],
  ["Teperberg", "טפרברג"],
  ["Binyamina", "בנימינה"],
  ["Nana", "ננה"],
  ["Amphorae", "אמפורה"],
  ["Carmel", "כרמל", "יקבי כרמל"],
  ["Castel", "קסטל", "דומיין דו קסטל"],
  ["Flam", "פלם"],
  ["Assaf", "אסף"],
  ["Tulip", "טוליפ"],
  ["Yaffo", "יפו"],
  ["Alexander", "אלכסנדר"],
  ["Clos de Gat", "קלו דה גת"],
  ["Pelter", "פלטר"],
  ["Chateau Golan", "שאטו גולן"],
  ["Ella Valley", "עמק האלה"],
  ["Odem Mountain", "הר אודם"],
  ["Tabor", "תבור"],
  ["Or Haganuz", "אור הגנוז"],
  ["Jerusalem Wineries", "יקבי ירושלים"],
  ["Sasslove", "ססלוב"],
  ["Psagot", "פסגות"],
  ["Shiloh", "שילה"],
  ["Tzora", "צרעה"],
  ["Vitkin", "ויתקין"],
  ["Kadma", "קדמא"],
  ["Lueria", "לוריא"],
  ["Agur", "עגור"],
  ["Feldstein", "פלדשטיין"],
  ["Tzuba", "צובה"],
  ["Ben Ami", "בן עמי"],
  ["Segal", "סגל"],
  ["Bazelet HaGolan", "בזלת הגולן"],
  ["Monfort", "מונפור"],
  ["Shvo", "שבו"],
  ["Livni", "ליבני"],
  ["Ephod", "אפוד"],
  ["Kfir", "כפיר"],
  ["Gva'ot", "גבעות"],
  ["Arza", "ארזה"],
  ["Har Bracha", "הר ברכה"],
  ["Hevron Heights", "הר חברון"],
  ["Moreli", "מורלי"],
  ["Margalit", "מרגלית"],
  ["Sea Horse", "סוסון ים"],
  ["Mond", "מונד"],
  ["Latroun", "לטרון"],
  ["Jezreel", "יזרעאל", "יקב יזרעאל"],
  ["Gilgal", "גלגל"],
  ["Lewinsohn", "לוינסון"],
  ["Netofa", "נטופה"],
  ["Ramat Negev", "רמת נגב"],
  ["Ashbel", "אשבל"],
  // From Wikidata (CC0): the Hebrew names of wineries the list already has.
  ["Golan Heights Winery", "יקבי רמת הגולן", "רמת הגולן"],
  ["Beringer", "ברינג'ר", "כרמי ברינג'ר"],
  ["Antinori", "אנטינורי"],
  ["Gush Etzion Winery", "יקב גוש עציון", "גוש עציון"],
  ["Gaja", "גאיה"],
  ["Hevron Heights Winery", "יקב רמת חברון", "רמת חברון"],
  ["Tulip Winery", "יקב טוליפ", "טוליפ"],
  ["Veuve Clicquot", "וו קליקו", "ווב קליקו"],
  ["Castello di Amorosa", "קסטלו די אמורוזה"],
  ["Hospices de Beaune", "הוספיס דה בון"],
  ["Taittinger", "טייטינגר"],
  ["Hayotzer", "היוצר", "יקב היוצר"],
  ["Henschke", "הנשקה"],
  ["Domaine du Castel", "יקב קסטל", "קסטל"],
  ["Château Musar", "שאטו מוסר"],
  ["Lahat", "יקב להט", "להט"],
  ["Chapoutier", "שפוטייה"],
  ["Château de Beaucastel", "שאטו דה בוקסטל"],
  ["Kishor", "כישור", "יקב כישור"],
  ["Lyrarakis", "ליראראקיס"],
  ["Morad", "יקב מורד", "מורד"],
  ["Château Haut-Brion", "שאטו או-בריון", "שאטו או בריון"],
  ["Château Mouton Rothschild", "שאטו מוטון רוטשילד", "מוטון רוטשילד"],
  ["Château Margaux", "שאטו מארגו", "שאטו מרגו"],
  ["Vega Sicilia", "וגה סיסיליה"],
  ["Château Latour", "שאטו לאטור"],
  ["Château d'Yquem", "שאטו ד'יקאם", "שאטו דיקם"],
  ["Château Cheval Blanc", "שאטו שבאל בלאן"],
  ["Château Montrose", "שאטו מונרוז"],
  ["Château Lafite Rothschild", "שאטו לאפיט רוטשילד", "לאפיט רוטשילד"],
  ["Château Ausone", "שאטו אוזון"],
  ["Stern", "יקב שטרן"],
  // Imported brands sold in Israel, as the supermarkets write them (scripts/israeli_producers.py).
  ["Gato Negro", "גאטו נגרו"],
  ["Blue Nun", "בלו נאן"],
  ["Bartenura", "ברטנורה"],
  ["Kedem", "קדם"],
  ["Efrat", "יקבי אפרת", "אפרת"],
  ["Don Julio", "דון חוליו"],
  ["Montesano", "מונטסאנו"],
  ["Casa di Luigi", "קזה די לואיג'י"],
];

/** Words on Israeli labels that are part of the wine's name in the wine list. */
const LABEL_WORDS: string[][] = [
  ["Reserve", "רזרב", "רזרבה"],
  ["Classic", "קלאסיק"],
  ["Estate", "אסטייט"],
  ["Special Reserve", "ספיישל רזרב"],
  ["Private Collection", "פרייבט קולקשן", "פרייבט"],
  ["Appellation", "אפליישן"],
  ["Single Vineyard", "כרם בודד", "סינגל ויניארד"],
  ["Vineyard", "כרם"],
  ["Blanc de Blancs", "בלאן דה בלאן"],
  ["Brut", "ברוט"],
  ["Late Harvest", "בציר מאוחר"],
  ["Heights Wine", "הייטס וויין"],
  ["Vision", "ויז'ן", "ויזן", "ויז׳ן"],
  ["Adama", "אדמה"],
  ["Meron", "מירון"],
  ["Yogev", "יוגב"],
  ["Noble", "נובל"],
  ["Yasmin", "יסמין"],
  ["El Rom", "אל רום"],
  ["Selected", "סלקטד"],
  ["Kayoumi", "קיומי"],
  ["Mediterranean", "מדיטרניאן"],
  ["Limited Edition", "לימיטד אדישן"],
  ["Impression", "אימפרשן"],
  ["Essence", "אסנס"],
  ["Legacy", "לגסי"],
  ["Har Tavor", "הר תבור"],
  ["Malkiya", "מלכיה"],
  ["Rehasim", "רחשים"],
  ["Fusion", "פיוז'ן", "פיוזן", "פיוז׳ן"],
  ["Unfiltered", "אנפילטרד"],
  ["Indigo", "אינדיגו"],
  ["Yiron", "יראון"],
  ["Forest", "יער יתיר"],
  ["Mount Amasa", "הר עמשא"],
  ["Classico", "קלאסיקו"],
  ["Black Tulip", "בלאק טוליפ"],
  ["White Tulip", "וייט טוליפ"],
  ["Legend", "לג'נד", "לגנד"],
  ["Mosaic", "מוזאיק", "פסיפס"],
  ["Secret Reserve", "סיקרט רזרב"],
  ["Israeli Journey", "מסע ישראלי"],
  ["Shoresh", "שורש"],
  ["Misty Hills", "מיסטי הילס"],
  ["Sycra", "סיקרה"],
  ["Geshem", "גשם"],
  ["Eliad", "אליעד"],
  ["Neve", "נוה"],
  ["Ruach", "רוח"],
  ["Whole Clusters", "אשכולות שלמים"],
];

const TYPES: string[][] = [
  ["Red", "אדום", "אדומים"],
  ["White", "לבן", "לבנים"],
  ["Rosé", "רוזה", "ורוד"],
  ["Sparkling", "מבעבע", "מבעבעים", "תוסס"],
  ["Dessert", "קינוח", "יין קינוח", "מתוק"],
];

export type Kind = "grape" | "region" | "winery" | "type" | "country";
interface Alias { tokens: string[]; latin: string; kind: Kind }

const HEBREW = /[\u05d0-\u05ea]/;
export const hasHebrew = (s: string) => HEBREW.test(s);

let aliases: Alias[] | null = null;
let firstWords = new Set<string>();
const PREFIXES = ["מה", "וה", "בה", "לה", "שה", "ומ", "וב", "ו", "ה", "ב", "מ", "ל", "ש"];
let byLatin: Map<string, string[]> | null = null;

/** Hebrew country names come from the phone (Intl), from the wine list's English names and ISO codes. */
let countries: Record<string, string> = {};
export function setCountries(iso: Record<string, string>) {
  countries = iso;
  aliases = byLatin = null;
}

function build() {
  const list: Alias[] = (aliases = []);
  byLatin = new Map();
  const add = (rows: string[][], kind: Kind) => {
    for (const [latin, ...he] of rows) {
      for (const h of he) {
        const t = norm(h).split(" ").filter(Boolean);
        if (t.length) list.push({ tokens: t, latin, kind });
      }
      const k = norm(latin);
      byLatin!.set(k, [...(byLatin!.get(k) ?? []), ...he]);
    }
  };
  add(GRAPES, "grape");
  add(REGIONS, "region");
  add(WINERIES, "winery");
  add(LABEL_WORDS, "winery");
  add(TYPES, "type");
  const names = (() => { try { return new Intl.DisplayNames(["he"], { type: "region" }); } catch { return null; } })();
  const rows: string[][] = [["United States", "ארצות הברית", "ארה\"ב", "אמריקה"], ["South Africa", "דרום אפריקה"], ["New Zealand", "ניו זילנד"]];
  for (const [en, code] of Object.entries(countries)) {
    const he = names?.of(code);
    if (he && he !== code) rows.push([en, he]);
  }
  add(rows, "country");
  firstWords = new Set(list.map((a) => a.tokens[0]));
}

/** Hebrew names for a grape, region or winery written in Latin letters (for matching typed Hebrew). */
export function hebrewFor(latin: string | undefined): string[] {
  if (!latin) return [];
  if (!byLatin) build();
  const out: string[] = [];
  for (const part of latin.split("/")) out.push(...(byLatin!.get(norm(part)) ?? []));
  return out;
}

/** Whether two words differ by one letter: changed, missing or extra. */
function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

export interface HebrewQuery {
  /** The query with the Hebrew grape, winery and region words written in Latin letters. */
  text: string;
  region?: string;
  country?: string;
  type?: string;
}

/**
 * Reads a query typed in Hebrew: grapes and wineries become their Latin names, a region, country or
 * colour becomes a filter. The last word may be half-typed ("קברנה סו" → Cabernet Sauvignon).
 * Words it doesn't know ("יקב", "יין", a private wine's Hebrew name) are left out: the original query is searched as well.
 */
export function readHebrew(query: string, { misread = false } = {}): HebrewQuery {
  if (!aliases) build();
  // Words read off a label: the reader takes a final nun for "]" ("ירד]").
  const q = norm(misread ? query.replace(/\]/g, "ן") : query).split(" ").filter(Boolean);
  const out: HebrewQuery = { text: "" };
  const words: string[] = [];
  const typingLast = !misread && !/\s$/.test(query);
  const stripped = new Set<number>();
  let i = 0;
  while (i < q.length) {
    if (!HEBREW.test(q[i])) {
      if (!misread) words.push(q[i]);
      i++;
      continue;
    }
    let best: { a: Alias; len: number; exact: boolean; off: number } | null = null;
    for (const a of aliases!) {
      const len = Math.min(a.tokens.length, q.length - i);
      let ok = true, exact = len === a.tokens.length, off = 0;
      for (let k = 0; k < len && ok; k++) {
        const qt = q[i + k], at = a.tokens[k];
        if (qt === at) continue;
        // Read off a label: one letter misread in a longer word ("נליל" for "גליל", "פוביניון").
        if (misread && at.length >= 4 && oneOff(qt, at)) {
          off++;
          continue;
        }
        // Only the word being typed may be unfinished.
        if (typingLast && i + k === q.length - 1 && qt.length >= 2 && at.startsWith(qt)) exact = false;
        else ok = false;
      }
      if (!ok || (!exact && !typingLast)) continue;
      if (!exact && len < a.tokens.length && i + len !== q.length) continue;
      if (misread && off > len / 2) continue; // most of a phrase misread: not that phrase
      if (!best || len > best.len || (len === best.len && ((exact && !best.exact) || (exact === best.exact && off < best.off)))) best = { a, len, exact, off };
    }
    // Hebrew glues small words on: "מהגליל" (from the Galilee), "ומרלו" (and Merlot). Retry without them.
    if (!best && !stripped.has(i)) {
      const rest = PREFIXES.map((p) => (q[i].startsWith(p) ? q[i].slice(p.length) : "")).find((r) => r.length >= 3 && firstWords.has(r));
      if (rest) {
        q[i] = rest;
        stripped.add(i);
        continue;
      }
    }
    if (!best) {
      i++;
      continue;
    }
    const { a } = best;
    if (a.kind === "region") out.region ??= a.latin;
    else if (a.kind === "country") out.country ??= a.latin;
    else if (a.kind === "type") out.type ??= a.latin;
    else words.push(a.latin);
    i += best.len;
  }
  out.text = words.join(" ");
  return out;
}
