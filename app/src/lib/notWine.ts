// Is this photo a wine label at all? A bottle of water, a beer or a jar of olive oil has words too,
// and the wine list always has some wine that shares a word ("natural", "spring", "gold"). The phone's
// reader shows its best guesses however weak (right answers often score in the 30s), so before showing
// them the app looks at the words: anything that says wine keeps the guesses; words that say water, beer
// or juice, or a reading with nothing wine-like and only very weak matches, mean "not a wine label".
import { norm } from "./normalize";
import { readHebrew } from "./hebrewNames";

const WINE = new Set(`
wine wines winery wineries vineyard vineyards vigneron vignerons vignoble vignobles winemaker
vin vins vino vini vinho vinhos wein weine weingut sekt cava champagne prosecco cremant spumante espumante
bodega bodegas cantina cantine tenuta fattoria azienda quinta herdade chateau domaine clos
cuvee appellation aoc aop doc docg igt igp dop doca vqa vdp grosses gewachs pradikat
reserva riserva reserve crianza cru brut  sec secco seco demi doux dolce dulce trocken halbtrocken
tinto rosso rouge rose rosado rosato blanc blanco bianco branco tinta
sulfites sulphites solfiti sulfitos sulfiti sulfitos  vendemmia vendimia cosecha millesime jahrgang
estate bottled bouteille imbottigliato embotellado engarrafado
cabernet sauvignon merlot chardonnay pinot noir syrah shiraz riesling malbec tempranillo sangiovese
grenache garnacha nebbiolo zinfandel primitivo carmenere viognier semillon chenin gamay barbera
montepulciano corvina tannat pinotage gewurztraminer moscato muscat grigio verdejo albarino
touriga mourvedre monastrell carignan cinsault verdot franc
vinha vinhas uva uvas vigna vigne vigneto winzer weinbau ktima reserv
zweigelt gruner veltliner blaufrankisch aglianico glera trebbiano vermentino xinomavro agiorgitiko assyrtiko
saperavi rkatsiteli torrontes bonarda cortese dolcetto lambrusco marsanne roussanne sirah alicante mencia
godello garganega negroamaro nerello fiano greco falanghina furmint chasselas silvaner palomino macabeo viura
parellada roriz baga castelao arinto alvarinho loureiro argaman
rioja bordeaux bourgogne burgundy chianti barolo barbaresco brunello douro porto dao alentejo mendoza napa
sonoma marlborough barossa mosel rheingau pfalz toscana piemonte veneto alsace rhone loire medoc pauillac
margaux priorat ribera rueda chablis sancerre beaujolais valpolicella amarone stellenbosch maipo colchagua
יין יינות יקב יקבי ענבים בציר קברנה מרלו שרדונה סוביניון שיראז סירה פינו
`.trim().split(/\s+/));

const NOT_WINE = new Set(`
water waters eau eaux agua aguas acqua wasser mineral minerale minerali mineralwasser spring
beer beers bier biere cerveza cervezas birra lager pilsner pils stout ipa brewery brewing brasserie cerveceria
juice juices jus zumo succo saft nectar soda cola lemonade limonade limonata tonic
vodka whisky whiskey bourbon tequila rum rhum gin
milk lait leche latte milch oil olive huile aceite olio
kcal calories calorie nutrition nutritional sodium calcium magnesium bicarbonate bicarbonates fluoride potassium
מים מינרליים מינרלים מעיין בירה מיץ משקה סודה וודקה ויסקי שמן זית חלב נתרן סידן מגנזיום תזונתיים קלוריות
`.trim().split(/\s+/));

/** Alcohol as wine shows it: "13.5% vol", "12,5 % alc". */
const WINE_ABV = /\b(?:[89]|1[0-6])(?:[.,]\d)?\s?%\s?(?:vol|alc)/i;

export interface WineCheck {
  wine: boolean;
  /** A wine bottle, but the label couldn't be read (blur, glare, too far): ask for another photo, no guesses. */
  unreadable?: boolean;
  /** Only the picture doubts it. On 148 real phone photos of wine the picture model said no to 45, so it
   * never hides the guesses on its own: the screen shows them with a note. */
  doubt?: true;
  /** A word that says what it is instead ("water"), when one was read. */
  instead?: string;
}

/** At or above this, the picture looks like wine (public/bottle-model/README.md). */
export const WINE_PICTURE = 0.02;

/**
 * text: the words read on the label. best: the top match's score (0-100), if any.
 * isWine: Claude's own answer, when Claude read the label.
 * picture: the photo's chance of showing wine (lib/bottleCheck.ts); null when that check could not run.
 */
/** Real words read surely: four letters or more, at 85% or more. Stray letters on a photo of feet or a sofa aren't. */
export const SURE_WORDS = { min: 2 };
/** Below this best match score (0-100), a label with hardly a real word read counts as unreadable. */
export const UNREADABLE_BELOW = 40;
export const sureWords = (words: [string, number][]) =>
  words.filter(([t, c]) => c >= 85 && /^\p{L}{4,}$/u.test(t.replace(/[.,;:!'"()]/g, ""))).length;

export function checkWine(text: string, best: number | undefined, isWine?: boolean, picture?: number | null, read?: [string, number][]): WineCheck {
  if (isWine === false) return { wine: false };
  const words = norm(text).split(" ").filter(Boolean);
  if (isWine === true || WINE_ABV.test(text) || words.some((w) => WINE.has(w))) return { wine: true };
  // Hebrew: a known grape, winery or region ("ברקן", "קברנה סוביניון", "גליל").
  const he = /[\u05d0-\u05ea]/.test(text) ? readHebrew(text, { misread: true }) : null;
  if (he && (he.text || he.region)) return { wine: true };
  // A word that says what it is: a water bottle can look like a wine bottle.
  const instead = words.find((w) => NOT_WINE.has(w));
  if (instead) return { wine: false, instead };
  // Nothing in the words either way: the picture decides; without it, weak matches only are as good as none.
  // The picture doubts it and hardly a real word was read: not a wine label, no guesses. On 180 photos of
  // other things the guesses went from 180 to 11; on 148 real wine photos 7 were hidden, none with the
  // right wine among its guesses.
  if (picture != null && picture < WINE_PICTURE && read && sureWords(read) < SURE_WORDS.min) return { wine: false };
  // Hardly a real word read and nothing matched well: the guesses would be noise. On saved scans this asked
  // for a retake on 5 of 148 real photos and 2 of the 100 test labels, none with the right wine in its guesses.
  if (read && sureWords(read) < SURE_WORDS.min && (best ?? 0) < UNREADABLE_BELOW) return { wine: false, unreadable: true };
  if (picture != null) return picture >= WINE_PICTURE ? { wine: true } : { wine: false, doubt: true };
  return { wine: (best ?? 0) >= 25 };
}
