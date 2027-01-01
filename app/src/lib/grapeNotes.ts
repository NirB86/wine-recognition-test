// What to expect in the glass: the aromas a grape usually gives, the taste, and the feel on the tongue.
// Common descriptors from sommelier guides, per grape; taste and feel are worked out from the wine's
// style, body, tannin and acidity. General guidance for the grape, not a tasting of the bottle.
import { tk, tr } from "./i18n";

// The aroma words, kept to one list so each is translated once.
const A = {
  blackcurrant: tk("blackcurrant"), blackCherry: tk("black cherry"), redCherry: tk("red cherry"), raspberry: tk("raspberry"),
  strawberry: tk("strawberry"), plum: tk("plum"), blackberry: tk("blackberry"), blueberry: tk("blueberry"), fig: tk("fig"),
  prune: tk("prune"), raisin: tk("raisin"), driedFruit: tk("dried fruit"), greenPepper: tk("green pepper"),
  blackPepper: tk("black pepper"), violet: tk("violet"), rose: tk("rose"), cedar: tk("cedar"), tobacco: tk("tobacco"),
  leather: tk("leather"), earth: tk("earth"), mushroom: tk("mushroom"), vanilla: tk("vanilla"), chocolate: tk("chocolate"),
  coffee: tk("coffee"), mint: tk("mint"), herbs: tk("dried herbs"), olive: tk("black olive"), smoke: tk("smoke"),
  licorice: tk("licorice"), spice: tk("sweet spice"), clove: tk("clove"), lemon: tk("lemon"), lime: tk("lime"),
  grapefruit: tk("grapefruit"), greenApple: tk("green apple"), pear: tk("pear"), peach: tk("peach"), apricot: tk("apricot"),
  pineapple: tk("pineapple"), mango: tk("mango"), passionFruit: tk("passion fruit"), melon: tk("melon"), honey: tk("honey"),
  butter: tk("butter"), toast: tk("toast"), nuts: tk("nuts"), almond: tk("almond"), brioche: tk("brioche"),
  whiteFlowers: tk("white flowers"), jasmine: tk("jasmine"), lychee: tk("lychee"), petrol: tk("petrol"), stone: tk("wet stone"),
  grass: tk("cut grass"), gooseberry: tk("gooseberry"), ginger: tk("ginger"), orangePeel: tk("orange peel"),
  caramel: tk("caramel"), tar: tk("tar"), game: tk("game"), sourCherry: tk("sour cherry"), tomatoLeaf: tk("tomato leaf"),
  cranberry: tk("cranberry"), pomegranate: tk("pomegranate"), orangeBlossom: tk("orange blossom"), saline: tk("sea breeze"),
  quince: tk("quince"), hay: tk("hay"), redCurrant: tk("redcurrant"), cinnamon: tk("cinnamon"), walnut: tk("walnut"), whitePepper: tk("white pepper"),
};

// Grape names as the wine list spells them (lower case).
const AROMAS: Record<string, string[]> = {
  "cabernet sauvignon": [A.blackcurrant, A.blackCherry, A.cedar, A.greenPepper, A.tobacco],
  merlot: [A.plum, A.blackCherry, A.chocolate, A.vanilla],
  "pinot noir": [A.redCherry, A.raspberry, A.strawberry, A.mushroom, A.earth],
  "syrah/shiraz": [A.blackberry, A.blackPepper, A.smoke, A.olive, A.licorice],
  "petite sirah": [A.blueberry, A.blackberry, A.blackPepper, A.chocolate],
  malbec: [A.plum, A.blackberry, A.violet, A.chocolate],
  tempranillo: [A.redCherry, A.plum, A.leather, A.tobacco, A.vanilla],
  sangiovese: [A.sourCherry, A.tomatoLeaf, A.herbs, A.earth],
  nebbiolo: [A.rose, A.tar, A.redCherry, A.licorice],
  grenache: [A.strawberry, A.raspberry, A.spice, A.herbs],
  garnacha: [A.strawberry, A.raspberry, A.spice, A.herbs],
  zinfandel: [A.blackberry, A.raisin, A.spice, A.blackPepper],
  primitivo: [A.blackberry, A.raisin, A.spice, A.blackPepper],
  "cabernet franc": [A.raspberry, A.greenPepper, A.violet, A.herbs],
  carmenere: [A.plum, A.greenPepper, A.spice, A.chocolate],
  "carménère": [A.plum, A.greenPepper, A.spice, A.chocolate],
  tannat: [A.blackberry, A.plum, A.smoke, A.licorice],
  "touriga nacional": [A.violet, A.blackberry, A.blueberry, A.herbs],
  montepulciano: [A.sourCherry, A.plum, A.herbs, A.licorice],
  barbera: [A.sourCherry, A.plum, A.herbs],
  dolcetto: [A.blackCherry, A.plum, A.almond, A.licorice],
  corvina: [A.sourCherry, A.almond, A.herbs],
  gamay: [A.redCherry, A.raspberry, A.strawberry, A.violet],
  pinotage: [A.plum, A.blackberry, A.smoke, A.coffee],
  "petit verdot": [A.blackberry, A.violet, A.herbs, A.spice],
  mourvedre: [A.blackberry, A.game, A.blackPepper, A.herbs],
  "mourvèdre": [A.blackberry, A.game, A.blackPepper, A.herbs],
  "carignan/cariñena": [A.redCherry, A.blackberry, A.herbs, A.licorice],
  carignan: [A.redCherry, A.blackberry, A.herbs, A.licorice],
  marselan: [A.blackCherry, A.raspberry, A.spice, A.mint],
  argaman: [A.plum, A.blackCherry, A.spice],
  cinsault: [A.strawberry, A.raspberry, A.rose],
  "nero d'avola": [A.blackCherry, A.plum, A.licorice],
  aglianico: [A.blackCherry, A.smoke, A.leather, A.licorice],
  "pinot meunier": [A.redCherry, A.raspberry, A.toast],

  chardonnay: [A.greenApple, A.lemon, A.pineapple, A.butter, A.vanilla],
  "sauvignon blanc": [A.grapefruit, A.gooseberry, A.passionFruit, A.grass],
  riesling: [A.lime, A.greenApple, A.peach, A.petrol, A.stone],
  "pinot grigio": [A.pear, A.lemon, A.greenApple, A.almond],
  "pinot gris": [A.pear, A.peach, A.honey, A.spice],
  "chenin blanc": [A.quince, A.greenApple, A.honey, A.hay],
  viognier: [A.apricot, A.peach, A.orangeBlossom, A.honey],
  "gewürztraminer": [A.lychee, A.rose, A.ginger, A.orangePeel],
  gewurztraminer: [A.lychee, A.rose, A.ginger, A.orangePeel],
  albariño: [A.peach, A.lemon, A.grapefruit, A.saline],
  albarino: [A.peach, A.lemon, A.grapefruit, A.saline],
  "grüner veltliner": [A.greenApple, A.lime, A.whitePepper, A.grass],
  semillon: [A.lemon, A.honey, A.hay, A.toast],
  "sémillon": [A.lemon, A.honey, A.hay, A.toast],
  verdejo: [A.lime, A.greenApple, A.grass, A.almond],
  vermentino: [A.lime, A.grapefruit, A.herbs, A.saline],
  "muscat/moscato": [A.orangeBlossom, A.peach, A.apricot, A.jasmine],
  "muscat/moscato bianco": [A.orangeBlossom, A.peach, A.apricot, A.jasmine],
  "muscat of alexandria": [A.orangeBlossom, A.apricot, A.honey],
  "emerald riesling": [A.lime, A.greenApple, A.whiteFlowers],
  colombard: [A.lime, A.grapefruit, A.greenApple],
  "french colombard": [A.lime, A.grapefruit, A.greenApple],
  roussanne: [A.pear, A.honey, A.herbs, A.nuts],
  marsanne: [A.pear, A.almond, A.honey],
  "grenache blanc": [A.pear, A.greenApple, A.herbs, A.almond],
  verdelho: [A.lime, A.peach, A.honey, A.nuts],
  torrontés: [A.jasmine, A.peach, A.lemon],
  "arinto de bucelas": [A.lemon, A.greenApple, A.stone],
  loureiro: [A.lime, A.whiteFlowers, A.greenApple],
  "trebbiano": [A.lemon, A.greenApple, A.almond],
  glera: [A.greenApple, A.pear, A.whiteFlowers],
  fiano: [A.pear, A.honey, A.nuts],
  furmint: [A.lime, A.quince, A.honey, A.stone],
  assyrtiko: [A.lemon, A.stone, A.saline],
};

// Without a known grape: the style's usual aromas.
const BY_KIND: Record<string, string[]> = {
  red: [A.redCherry, A.plum, A.spice], white: [A.lemon, A.greenApple, A.whiteFlowers], rose: [A.strawberry, A.raspberry, A.peach],
  sparkling: [A.greenApple, A.lemon, A.toast, A.brioche], sweet: [A.apricot, A.honey, A.orangePeel],
  fortified: [A.driedFruit, A.caramel, A.nuts, A.spice],
};

/** Port and other fortified wines by style: the aromas differ more by style than by grape. */
function fortifiedAromas(name: string): string[] {
  const n = name.toLowerCase();
  if (/tawny|colheita|טוני/.test(n)) return [A.caramel, A.walnut, A.driedFruit, A.orangePeel].map((x) => tr(x));
  if (/white port|porto branco|blanco|lágrima/.test(n)) return [A.apricot, A.nuts, A.honey].map((x) => tr(x));
  if (/fino|manzanilla/.test(n)) return [A.almond, A.saline, A.brioche].map((x) => tr(x));
  if (/amontillado|oloroso|madeira|marsala/.test(n)) return [A.walnut, A.caramel, A.driedFruit].map((x) => tr(x));
  if (/port|porto|פורט/.test(n)) return [A.blackberry, A.plum, A.chocolate, A.spice].map((x) => tr(x));
  return BY_KIND.fortified.map((x) => tr(x));
}

export interface Notes { aromas: string[]; taste: string; feel: string }

/**
 * kind: from serving.kindOf. tannin 0-3, body 0-4 (very light … very full), acid "Low" | "Medium" | "High" | "".
 */
export function notesOf(kind: string, grapes: string[], tannin: number, body: number, acidity: string, name = "", type = ""): Notes {
  let aromas: string[] = [];
  if (kind === "fortified") aromas = fortifiedAromas(`${name} ${type}`);
  else {
    const seen = new Set<string>();
    for (const g of grapes.slice(0, 3)) {
      const list = AROMAS[g.toLowerCase()] ?? AROMAS[g.toLowerCase().split("/")[0]];
      for (const a of list ?? []) if (!seen.has(a) && seen.size < (grapes.length > 1 ? 6 : 5)) seen.add(a);
    }
    aromas = [...(seen.size ? seen : BY_KIND[kind] ?? BY_KIND.red)].map((x) => tr(x));
    if (kind === "sparkling" && seen.size) aromas.push(tr(A.toast));
  }

  const acid = acidity.toLowerCase();
  const sweet = kind === "sweet" || kind === "fortified" || /(?<!\p{L})(semi|demi|dolce|dulce|doux|moelleux|lieblich|sweet|מתוק|מתוקה|חצי יבש|חצי-יבש)(?!\p{L})/iu.test(name);
  const parts: string[] = [];
  parts.push(sweet ? (kind === "sweet" || kind === "fortified" ? tr("sweet") : tr("off-dry, a touch sweet")) : tr("dry"));
  parts.push(body >= 3 ? tr("full-bodied") : body === 2 || (body === 0 && kind === "red") ? tr("medium-bodied") : tr("light-bodied"));
  if (kind === "red" || kind === "fortified") parts.push(tannin >= 3 ? tr("firm tannins") : tannin === 2 ? tr("smooth tannins") : tr("soft tannins"));
  parts.push(acid === "high" ? tr("lively acidity") : acid === "low" ? tr("soft acidity") : tr("balanced acidity"));
  if (kind === "fortified") parts.push(tr("high alcohol"));
  const taste = parts.join(", ");

  const feel =
    kind === "sparkling" ? tr("Lively bubbles that clean the palate; crisp and refreshing.")
      : kind === "fortified" ? tr("Rich and warming from the added spirit; a little goes a long way.")
        : kind === "sweet" ? tr("Rich and luscious; good acidity keeps it from feeling heavy.")
          : kind === "red" ? (tannin >= 3 ? tr("Grips and dries the gums at first, then softens with food.")
            : tannin === 2 ? tr("Smooth, with a gentle grip at the end.") : tr("Silky and light; slips down easily."))
            : kind === "rose" ? tr("Light and juicy; refreshing when cold.")
              : body >= 3 ? tr("Round and creamy, fills the mouth.")
                : acid === "high" ? tr("Crisp and mouth-watering.") : tr("Fresh and light.");
  return { aromas, taste: taste.charAt(0).toUpperCase() + taste.slice(1) + ".", feel };
}
