// Wine areas inside a country, for "Where in France?": the sommelier picks wines made around you,
// then next door, then the rest of the country. A wine's region in the list is often its appellation
// (Margaux, Pouilly-Fumé), so each area lists the appellation words that belong to it. Checked in
// order: the first area with a matching word wins (so "Montepulciano d'Abruzzo" is checked before
// Tuscany's Montepulciano). Cities are hints for people who don't think in wine regions.
import { norm } from "./normalize";
import { tk } from "./i18n";

export interface Area { id: string; name: string; cities: string; words: string[]; near: string[]; hidden?: boolean }

const A = (id: string, name: string, cities: string, words: string, near: string, hidden = false): Area =>
  ({ id, name, cities, words: words.split(",").map((w) => norm(w.trim())).filter(Boolean), near: near ? near.split(",") : [], hidden });

export const AREAS: Record<string, Area[]> = {
  France: [
    A("fr-bdx", tk("Bordeaux"), "Bordeaux, Libourne", "libournais,guyenne,cerons,bordeaux,medoc,margaux,pauillac,saint-julien,saint-estephe,pessac,graves,sauternes,barsac,saint-emilion,pomerol,fronsac,entre-deux-mers,listrac,moulis,cotes de bourg,blaye,castillon,cadillac,francs,loupiac,sainte-croix-du-mont", "fr-sw,fr-loire"),
    A("fr-bur", tk("Burgundy"), "Dijon, Beaune", "coteaux bourguignons,saint-bris,bourgogne,burgundy,cote de beaune,cote de nuits,chablis,meursault,gevrey,vosne,nuits-saint-georges,pommard,volnay,beaune,puligny,chassagne,corton,macon,pouilly-fuisse,pouilly-vinzelles,santenay,mercurey,givry,rully,montrachet,chambolle,morey,vougeot,savigny,aloxe,marsannay,fixin,saint-aubin,saint-veran,auxey,monthelie,ladoix,maranges,irancy,pernand,echezeaux,musigny,chambertin,cote chalonnaise,vire-clesse,montagny,bouzeron,saint-romain", "fr-rhone,fr-cha,fr-jura"),
    A("fr-rhone", tk("Rhône and Beaujolais"), "Lyon, Avignon", "vaucluse,ardeche,rhone,chateauneuf,gigondas,vacqueyras,cote-rotie,cote rotie,hermitage,crozes,saint-joseph,cornas,condrieu,ventoux,luberon,lirac,tavel,rasteau,cairanne,vinsobres,costieres de nimes,beaumes,grignan,saint-peray,chateau-grillet,collines rhodaniennes,beaujolais,morgon,fleurie,moulin-a-vent,brouilly,julienas,chenas,chiroubles,regnie,saint-amour,coteaux du lyonnais", "fr-bur,fr-prov,fr-jura"),
    A("fr-loire", tk("Loire Valley"), "Nantes, Tours, Angers", "loire,sancerre,pouilly-fume,vouvray,saumur,touraine,chinon,bourgueil,muscadet,anjou,savennieres,montlouis,quincy,reuilly,menetou,cheverny,coteaux du layon,quarts de chaume,bonnezeaux,nantais,saint-nicolas", "fr-bdx,fr-paris"),
    A("fr-als", tk("Alsace"), "Strasbourg, Colmar", "alsace", "fr-cha,fr-bur"),
    A("fr-cha", tk("Champagne"), "Reims, Épernay", "champagne,coteaux champenois", "fr-bur,fr-als"),
    A("fr-prov", tk("Provence"), "Marseille, Nice", "alpilles,var,provence,bandol,cassis,bellet,palette,baux,coteaux d'aix,varois,mediterranee", "fr-rhone,fr-lang,fr-corse"),
    A("fr-lang", tk("Languedoc-Roussillon"), "Montpellier, Perpignan", "aude,thongue,montpeyroux,frontignan,carcassonne,beziers,narbonne,sable de camargue,saint-drezery,saint-guilhem,languedoc,roussillon,pays d'oc,corbieres,minervois,faugeres,saint-chinian,pic saint-loup,fitou,limoux,collioure,banyuls,maury,rivesaltes,terrasses du larzac,la clape,picpoul,herault,cotes catalanes,cabardes,malepere,cevennes,gard", "fr-rhone,fr-sw,fr-prov"),
    A("fr-sw", tk("South West"), "Toulouse, Cahors", "south west,sud-ouest,gers,montravel,cahors,madiran,jurancon,gaillac,bergerac,monbazillac,pecharmant,buzet,fronton,gascogne,irouleguy,marcillac,cotes de duras,saint-mont,tolosan,tursan,cotes du lot,marmandais,pacherenc,cotes de gascogne", "fr-bdx,fr-lang"),
    A("fr-jura", tk("Jura and Savoie"), "Annecy, Chambéry", "jura,arbois,chateau-chalon,l'etoile,savoie,bugey,seyssel", "fr-bur,fr-rhone"),
    A("fr-corse", tk("Corsica"), "Ajaccio, Bastia", "ile de beaute,corse,corsica,patrimonio,ajaccio", "fr-prov"),
    A("fr-paris", tk("Paris and the north"), "Paris, Lille", "", "fr-cha,fr-loire,fr-bur"),
  ],
  Italy: [
    A("it-abr", tk("Central Italy: Rome, Umbria, Marche, Abruzzo"), "Rome, Perugia, Ancona", "rosso piceno,terre di chieti,controguerra,castelli romani,abruzzo,montepulciano d'abruzzo,trebbiano d'abruzzo,cerasuolo,umbria,montefalco,orvieto,torgiano,marche,verdicchio,conero,lacrima,offida,lazio,frascati,cesanese,est! est,molise", "it-tus,it-emi"),
    A("it-pie", tk("Piedmont"), "Turin, Alba", "liguria,ligure,colli di luni,pinerolese,alta langa,verduno,coste della sesia,piemonte,piedmont,barolo,barbaresco,langhe,alba,asti,gavi,roero,monferrato,ghemme,gattinara,dogliani,nizza,moscato d'asti,brachetto,erbaluce,valle d'aosta", "it-lom"),
    A("it-tus", tk("Tuscany"), "Florence, Siena", "montecucco,cortona,sant'antimo,toscana,tuscany,chianti,montalcino,montepulciano,bolgheri,maremma,morellino,carmignano,san gimignano,scansano,suvereto,vin santo,costa toscana", "it-abr,it-emi"),
    A("it-ne", tk("Friuli, Trentino and Alto Adige"), "Trieste, Trento, Bolzano", "venezia giulia,friuli,collio,alto adige,sudtirol,trentino,trento,isonzo,colli orientali,carso,teroldego,vigneti delle dolomiti", "it-ven"),
    A("it-ven", tk("Veneto"), "Venice, Verona", "venezia,rosso veronese,garda,colli berici,valdadige,veneto,valpolicella,amarone,soave,prosecco,bardolino,verona,delle venezie,lugana,conegliano,valdobbiadene,treviso,custoza,piave,recioto,colli euganei,breganze", "it-ne,it-lom"),
    A("it-lom", tk("Lombardy"), "Milan", "ronchi di brescia,lombardia,lombardy,franciacorta,oltrepo,valtellina,sforzato,provincia di pavia", "it-pie,it-ven"),
    A("it-emi", tk("Emilia-Romagna"), "Bologna, Modena", "rubicone,modena,reggiano,gutturnio,emilia,romagna,lambrusco,colli piacentini", "it-tus,it-ven"),
    A("it-south", tk("Southern Italy"), "Naples, Bari", "brindisi,taburno,costa d'amalfi,campania,taurasi,fiano,greco di tufo,falanghina,aglianico,vulture,puglia,salento,primitivo,manduria,negroamaro,salice,castel del monte,calabria,ciro,basilicata,irpinia,sannio,vesuvio,gioia del colle", "it-abr,it-isl"),
    A("it-isl", tk("Sicily and Sardinia"), "Palermo, Catania, Cagliari", "alghero,sicilia,sicily,siciliane,etna,marsala,pantelleria,vittoria,sardegna,sardinia,cannonau,gallura,sulcis,noto,menfi,isola dei nuraghi", "it-south"),
  ],
  Spain: [
    A("es-cyl", tk("Castilla y León"), "Valladolid, Salamanca", "zamora,sardon,ribera del duero,rueda,toro,bierzo,castilla y leon,cigales,arlanza,arribes,tierra de leon", "es-rioja,es-mad,es-gal"),
    A("es-rioja", tk("Rioja, Navarra and the Basque Country"), "Logroño, Pamplona, Bilbao", "pais vasco,queiles,sadacia,arinzano,otazu,rioja,navarra,txakoli,getariako,bizkaiko,alava", "es-cyl,es-ara"),
    A("es-cat", tk("Catalonia"), "Barcelona", "catalunya,cataluna,penedes,cava,priorat,montsant,emporda,terra alta,costers del segre,tarragona,conca de barbera,alella,pla de bages,corpinnat", "es-ara,es-val"),
    A("es-gal", tk("Galicia"), "Santiago, Vigo", "galicia,rias baixas,ribeiro,ribeira sacra,valdeorras,monterrei", "es-cyl"),
    A("es-and", tk("Andalusia"), "Seville, Málaga, Jerez", "cadiz,jaen,jerez,xeres,sherry,manzanilla,montilla,malaga,sanlucar,andalucia,fino,oloroso,amontillado,palo cortado,condado de huelva", "es-mad"),
    A("es-mad", tk("Madrid and the centre"), "Madrid, Toledo", "extremadura,guadiana,valdepusa,madrid,la mancha,castilla,valdepenas,mentrida,almansa,manchuela,ucles,ribera del jucar", "es-cyl,es-val"),
    A("es-val", tk("Valencia and Murcia"), "Valencia, Alicante, Murcia", "valencia,utiel,alicante,jumilla,yecla,bullas,murcia", "es-mad,es-cat"),
    A("es-ara", tk("Aragón"), "Zaragoza", "aragon,carinena,campo de borja,calatayud,somontano", "es-rioja,es-cat"),
    A("es-isl", tk("The Balearic and Canary Islands"), "Palma, Tenerife", "islas baleares,baleares,mallorca,binissalem,ibiza,menorca,lanzarote,tenerife,canarias,canary,la palma,gran canaria", ""),
  ],
  "United States": [
    A("us-nc", tk("Northern California: Napa, Sonoma"), "San Francisco", "oak knoll,santa clara,suisun,marin,yorkville,redwood valley,napa,sonoma,russian river,carneros,st. helena,st helena,rutherford,oakville,calistoga,stags leap,alexander valley,dry creek,mendocino,anderson valley,north coast,howell mountain,spring mountain,mount veeder,diamond mountain,atlas peak,yountville,coombsville,knights valley,chalk hill,green valley,lake county,livermore,santa cruz,contra costa,san francisco bay,fort ross,petaluma,bennett valley", "us-ca,us-cc,us-in"),
    A("us-cc", tk("California's Central Coast"), "Santa Barbara, San Luis Obispo", "carmel valley,central coast,paso robles,santa barbara,santa lucia,edna valley,sta. rita,santa rita,santa maria,santa ynez,monterey,arroyo seco,chalone,san luis obispo,arroyo grande,ballard canyon,happy canyon,los olivos,san benito", "us-ca,us-nc,us-so"),
    A("us-so", tk("Southern California"), "Los Angeles, San Diego", "south coast,temecula,malibu,ramona,san diego,cucamonga", "us-ca,us-cc"),
    A("us-in", tk("Inland California: Lodi, Sierra Foothills"), "Sacramento", "calaveras,lodi,sierra foothills,amador,el dorado,clarksburg,central valley,sacramento,fiddletown,shenandoah valley", "us-ca,us-nc"),
    A("us-ca", "California", "", "california", "us-nc,us-cc", true),
    A("us-or", tk("Oregon"), "Portland", "oregon,willamette,dundee,eola,chehalem,yamhill,ribbon ridge,umpqua,rogue,applegate,mcminnville", "us-wa"),
    A("us-wa", tk("Washington State"), "Seattle", "puget sound,lake chelan,washington,columbia valley,walla walla,yakima,red mountain,horse heaven,wahluke,rattlesnake,ancient lakes,columbia gorge", "us-or"),
    A("us-ny", tk("New York"), "New York City", "new york,finger lakes,long island,north fork,hamptons,hudson,seneca,cayuga,niagara escarpment", "us-east"),
    A("us-east", tk("Virginia and the East Coast"), "Washington DC, Philadelphia", "virginia,monticello,north carolina,maryland,pennsylvania,new jersey,middleburg,shenandoah,connecticut,massachusetts", "us-ny"),
    A("us-tx", tk("Texas"), "Houston, Austin, Dallas", "texas,high plains,hill country", ""),
  ],
};

const cache = new Map<string, string>();
/** The area a wine comes from, by its region (and its name when the region is blank), or "". */
export function areaOf(country: string, region?: string, name?: string): string {
  const list = AREAS[country];
  if (!list) return "";
  const key = `${country}|${region ?? ""}|${region ? "" : name ?? ""}`;
  let hit = cache.get(key);
  if (hit !== undefined) return hit;
  const r = ` ${norm(region || name || "")} `;
  const area = list.find((a) => a.words.some((w) => r.includes(` ${w} `) || r.includes(` ${w}`) && w.length >= 5));
  hit = area?.id ?? "";
  cache.set(key, hit);
  return hit;
}
export const areasIn = (country: string) => (AREAS[country] ?? []).filter((a) => !a.hidden);
export const areaById = (id: string) => Object.values(AREAS).flat().find((a) => a.id === id);

// Each kind of wine's home areas in a country: where a sommelier would buy it. A Pinot Noir in Lyon
// comes from Burgundy, not from the odd Pinot made in the Rhône. Kind ids as in lib/sommelier KINDS.
const HOMES: Record<string, Record<string, string>> = {
  France: {
    cab: "fr-bdx", merlot: "fr-bdx", cabfranc: "fr-loire,fr-bdx", malbec: "fr-sw", tannat: "fr-sw", pinot: "fr-bur,fr-als",
    gamay: "fr-rhone,fr-loire", syrah: "fr-rhone,fr-lang", grenache: "fr-rhone,fr-lang,fr-prov", carignan: "fr-lang",
    chardonnay: "fr-bur,fr-cha,fr-jura", sauvblanc: "fr-loire,fr-bdx", chenin: "fr-loire", riesling: "fr-als", gewurz: "fr-als",
    pinotgrigio: "fr-als", viognier: "fr-rhone,fr-lang", rose: "fr-prov,fr-rhone,fr-lang", sparkling: "fr-cha,fr-loire,fr-als,fr-bur",
    moscato: "fr-rhone,fr-lang,fr-als",
  },
  Italy: {
    nebbiolo: "it-pie,it-lom", barbera: "it-pie", sangiovese: "it-tus,it-emi", moscato: "it-pie", pinotgrigio: "it-ne,it-ven",
    prosecco: "it-ven,it-ne", sparkling: "it-lom,it-ne,it-pie", nerodavola: "it-isl", zinfandel: "it-south", merlot: "it-ne,it-tus",
    cab: "it-tus", chardonnay: "it-ne,it-lom", sauvblanc: "it-ne", gewurz: "it-ne", riesling: "it-ne", grenache: "it-isl",
    carignan: "it-isl", syrah: "it-tus,it-isl", rose: "it-south,it-ven", pinot: "it-ne,it-lom",
  },
  Spain: {
    tempranillo: "es-rioja,es-cyl,es-mad", grenache: "es-ara,es-cat,es-rioja,es-mad", albarino: "es-gal", sparkling: "es-cat",
    carignan: "es-cat,es-ara", chardonnay: "es-cat", cab: "es-cat", merlot: "es-cat", sauvblanc: "es-cyl", rose: "es-rioja",
    moscato: "es-val,es-and", syrah: "es-mad,es-val",
  },
  "United States": {
    cab: "us-nc,us-wa,us-ca", merlot: "us-wa,us-nc,us-ca", pinot: "us-or,us-cc,us-nc,us-ca", chardonnay: "us-nc,us-cc,us-or,us-ca",
    zinfandel: "us-nc,us-in,us-cc,us-ca", syrah: "us-wa,us-cc", sauvblanc: "us-nc,us-ca", riesling: "us-ny,us-wa,us-or",
    cabfranc: "us-ny,us-east,us-wa", viognier: "us-east,us-cc", grenache: "us-cc", pinotgrigio: "us-or", sparkling: "us-nc,us-or,us-ny",
    rose: "us-nc,us-cc", malbec: "us-wa", gewurz: "us-ny", tempranillo: "us-tx,us-or",
  },
};
/** The home areas of a kind of wine in a country (none: the country has no home for it). */
export const homesOf = (country: string, kind: string): string[] => (HOMES[country]?.[kind] ?? "").split(",").filter(Boolean);

// Each kind's classic home in the world: the pick for a place that makes little wine (and when a wine
// country has to look abroad). [country, area id when the area is in AREAS]
const GLOBAL: Record<string, [string, string?]> = {
  cab: ["France", "fr-bdx"], merlot: ["France", "fr-bdx"], pinot: ["France", "fr-bur"], syrah: ["France", "fr-rhone"],
  malbec: ["Argentina"], tempranillo: ["Spain", "es-rioja"], sangiovese: ["Italy", "it-tus"], grenache: ["France", "fr-rhone"],
  nebbiolo: ["Italy", "it-pie"], zinfandel: ["United States", "us-nc"], gamay: ["France", "fr-rhone"], cabfranc: ["France", "fr-loire"],
  carignan: ["France", "fr-lang"], tannat: ["Uruguay"], barbera: ["Italy", "it-pie"], nerodavola: ["Italy", "it-isl"],
  touriga: ["Portugal"], sauvblanc: ["New Zealand"], chardonnay: ["France", "fr-bur"], riesling: ["Germany"],
  pinotgrigio: ["Italy", "it-ne"], gewurz: ["France", "fr-als"], chenin: ["France", "fr-loire"], albarino: ["Spain", "es-gal"],
  assyrtiko: ["Greece"], gruner: ["Austria"], viognier: ["France", "fr-rhone"], rose: ["France", "fr-prov"],
  sparkling: ["France", "fr-cha"], prosecco: ["Italy", "it-ven"], moscato: ["Italy", "it-pie"], port: ["Portugal"],
};
export const globalHome = (kind: string): { country: string; area?: string } | null => {
  const g = GLOBAL[kind];
  return g ? { country: g[0], area: g[1] } : null;
};
