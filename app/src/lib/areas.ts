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
  ],  Argentina: [
    A("ar-uco", tk("Uco Valley"), "Tunuyán, Tupungato", "uco,tupungato,gualtallary,altamira,la consulta,vista flores,tunuyan,san carlos", "ar-men,ar-sj"),
    A("ar-men", tk("Mendoza"), "Mendoza, San Rafael", "mendoza,lujan de cuyo,agrelo,perdriel,vistalba,las compuertas,maipu,san rafael", "ar-uco,ar-sj"),
    A("ar-sj", tk("San Juan and La Rioja"), "San Juan, La Rioja", "san juan,pedernal,tulum,la rioja,famatina,catamarca", "ar-men,ar-north"),
    A("ar-north", tk("Salta and the north"), "Salta, Tucumán, Jujuy", "salta,cafayate,calchaqui,jujuy,tucuman", "ar-sj"),
    A("ar-pat", tk("Patagonia"), "Neuquén, Bariloche", "patagonia,rio negro,neuquen,la pampa,chubut", "ar-ba"),
    A("ar-ba", tk("Buenos Aires and Córdoba"), "Buenos Aires, Córdoba, Rosario", "buenos aires,chapadmalal,cordoba", "ar-men,ar-pat"),
  ],
  Chile: [
    A("cl-north", tk("The north: Elqui, Limarí, Aconcagua"), "La Serena, Valparaíso", "atacama,elqui,limari,aconcagua,choapa", "cl-coast,cl-mai"),
    A("cl-coast", tk("The coast: Casablanca, San Antonio"), "Valparaíso, Viña del Mar", "casablanca,san antonio,leyda", "cl-north,cl-mai"),
    A("cl-mai", tk("Santiago and the Maipo Valley"), "Santiago", "maipo,santiago,pirque,puente alto", "cl-coast,cl-rap"),
    A("cl-rap", tk("Colchagua and Cachapoal"), "Rancagua, Santa Cruz", "rapel,colchagua,cachapoal,apalta,peumo", "cl-mai,cl-maule"),
    A("cl-maule", tk("Curicó and Maule"), "Talca, Curicó", "curico,lontue,maule,loncomilla,cauquenes", "cl-rap,cl-south"),
    A("cl-south", tk("The south: Itata, Bío-Bío"), "Concepción, Temuco", "itata,bio-bio,bio bio,malleco,osorno,patagonia", "cl-maule"),
  ],
  Australia: [
    A("au-sa", tk("South Australia: Barossa, McLaren Vale"), "Adelaide", "south australia,barossa,eden valley,high eden,mclaren,adelaide,fleurieu,langhorne,currency creek,piccadilly,lenswood,clare,coonawarra,limestone coast,padthaway,wrattonbully,mount benson,robe,mount gambier,riverland,mount lofty", "au-vic,au-nsw"),
    A("au-vic", tk("Victoria: Yarra, Mornington"), "Melbourne", "victoria,yarra,mornington,heathcote,port phillip,king valley,rutherglen,beechworth,geelong,pyrenees,great western,grampians,macedon,bendigo,henty,nagambie,strathbogie,gippsland,sunbury,alpine valleys,upper goulburn,swan hill,murray darling", "au-sa,au-nsw,au-tas"),
    A("au-nsw", tk("New South Wales: Hunter Valley"), "Sydney, Canberra", "new south wales,hunter,orange,mudgee,riverina,southern highlands,canberra,hilltops,tumbarumba,hastings river,gundagai,shoalhaven,new england", "au-vic,au-qld"),
    A("au-wa", tk("Western Australia: Margaret River"), "Perth", "western australia,margaret river,frankland,great southern,pemberton,mount barker,geographe,porongurup,swan valley,greater perth,blackwood,ferguson,manjimup", ""),
    A("au-tas", tk("Tasmania"), "Hobart, Launceston", "tasmania,coal river,freycinet,tamar,pipers river,huon", "au-vic"),
    A("au-qld", tk("Queensland"), "Brisbane", "queensland,granite belt", "au-nsw"),
  ],
  Germany: [
    A("de-mosel", tk("Mosel"), "Trier, Koblenz", "mosel,saar,ruwer,brauneberg,leiwen,graach,wehlen,trittenheim,bernkastel,kanzem,piesport,urzig,erden,ockfen,wiltingen,wintrich", "de-rhine,de-ahr"),
    A("de-rhine", tk("Rheingau, Rheinhessen and Nahe"), "Frankfurt, Mainz, Wiesbaden", "rheingau,rheinhessen,nahe,mittelrhein,hessische bergstrasse,nierstein,rudesheim,erbach,johannisberg,kiedrich,dienheim,assmannshausen,florsheim", "de-mosel,de-pfalz,de-franken"),
    A("de-pfalz", tk("Pfalz"), "Mannheim, Neustadt", "pfalz,deidesheim,forst,schweigen,bochingen,siebeldingen", "de-rhine,de-baden"),
    A("de-baden", tk("Baden and Württemberg"), "Stuttgart, Freiburg", "baden,wurttemberg,achkarren,burkheim,neipperg", "de-pfalz,de-franken"),
    A("de-franken", tk("Franken"), "Würzburg, Nuremberg, Munich", "franken,wurzburg,escherndorf", "de-rhine,de-baden"),
    A("de-ahr", tk("Ahr"), "Cologne, Bonn, Düsseldorf", "ahr,mayschoss,walporzheim,ahrweiler", "de-mosel,de-rhine"),
    A("de-east", tk("The east and north: Saale-Unstrut, Saxony"), "Berlin, Dresden, Leipzig, Hamburg", "saale-unstrut,sachsen", "de-franken"),
  ],
  Portugal: [
    A("pt-vv", tk("Vinho Verde and the Minho"), "Braga, Viana do Castelo", "vinho verde,minho,moncao,amarante,paiva", "pt-douro"),
    A("pt-douro", tk("Douro and Porto"), "Porto, Vila Real", "douro,duriense,porto,port,tras-os-montes,transmontano,valpacos,tavora", "pt-vv,pt-centre"),
    A("pt-centre", tk("Dão and Bairrada"), "Coimbra, Viseu", "dao,bairrada,beira,beiras", "pt-douro,pt-lis"),
    A("pt-lis", tk("Lisbon, Tejo and Setúbal"), "Lisbon, Setúbal", "lisboa,tejo,ribatejo,alenquer,bucelas,obidos,colares,arruda,setubal,palmela", "pt-centre,pt-alen"),
    A("pt-alen", tk("Alentejo"), "Évora, Beja", "alentejo,alentejano,evora,vidigueira,borba,reguengos,portalegre,redondo,moura", "pt-lis,pt-alg"),
    A("pt-alg", tk("Algarve"), "Faro, Lagos", "algarve,lagoa,tavira", "pt-alen"),
    A("pt-isl", tk("Madeira and the Azores"), "Funchal, Ponta Delgada", "madeira,madeirense,malmsey,bual,boal,verdelho,sercial,pico,biscoitos,acores,azores", ""),
  ],
  "South Africa": [
    A("za-stel", tk("Stellenbosch, Paarl and Franschhoek"), "Stellenbosch, Paarl", "stellenbosch,paarl,franschhoek,wellington,simonsberg,jonkershoek,banghoek,voor paardeberg", "za-cpt,za-swart,za-breede"),
    A("za-cpt", tk("Cape Town: Constantia, Durbanville"), "Cape Town", "constantia,durbanville,cape town,cape point,tygerberg,darling,groenekloof,philadelphia", "za-stel,za-swart"),
    A("za-swart", tk("Swartland and the west coast"), "Malmesbury", "swartland,tulbagh,citrusdal,piekenierskloof,olifants,cederberg,lutzville,bamboes", "za-cpt,za-stel"),
    A("za-coast", tk("The south coast: Elgin, Walker Bay"), "Hermanus", "elgin,walker bay,hemel-en-aarde,overberg,cape agulhas,elim,bot river,cape south coast,napier,malgas,swellendam", "za-stel,za-breede"),
    A("za-breede", tk("Robertson, Breede River and the Karoo"), "Worcester, Robertson", "robertson,breede,breedekloof,worcester,mcgregor,bonnievale,slanghoek,nuy,klein karoo,calitzdorp,prince albert,ceres,central orange", "za-stel,za-coast"),
    A("za-north", tk("Johannesburg and the north"), "Johannesburg, Pretoria, Durban", "", "za-stel,za-cpt"),
  ],
  Canada: [
    A("ca-bc", tk("British Columbia: Okanagan"), "Vancouver, Kelowna", "british columbia,okanagan,naramata,kelowna,fraser valley,vancouver island,similkameen,golden mile", ""),
    A("ca-on", tk("Ontario: Niagara"), "Toronto, Ottawa", "ontario,niagara,beamsville,four mile creek,st. david,st david,lincoln lakeshore,short hills,twenty mile,vinemount,creek shores,prince edward county,lake erie", "ca-east"),
    A("ca-east", tk("Quebec and the east"), "Montreal, Quebec City, Halifax", "quebec,nova scotia", "ca-on"),
  ],
  "New Zealand": [
    A("nz-north", tk("North Island: Hawke's Bay, Martinborough"), "Auckland, Wellington", "north island,hawke's bay,hawkes bay,auckland,martinborough,wairarapa,gisborne,gimblett,waiheke,kumeu,matakana,gladstone", "nz-marl"),
    A("nz-marl", tk("Marlborough and Nelson"), "Blenheim, Nelson", "marlborough,awatere,nelson", "nz-north,nz-south"),
    A("nz-south", tk("Canterbury and Central Otago"), "Christchurch, Queenstown, Dunedin", "central otago,otago,waipara,canterbury,bannockburn,gibbston,waitaki", "nz-marl"),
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
// Each area's heart on the map [latitude, longitude], for "Use my location": the nearest area when the
// town isn't one of its cities (Rhineland-Palatinate holds both the Mosel and the Pfalz).
export const AREA_AT: Record<string, [number, number]> = {
  "fr-bdx": [44.84, -0.45], "fr-bur": [47.02, 4.84], "fr-rhone": [45.2, 4.8], "fr-loire": [47.3, 0.1], "fr-als": [48.1, 7.33],
  "fr-cha": [49.1, 4.0], "fr-prov": [43.5, 6.1], "fr-lang": [43.4, 3.2], "fr-sw": [44.0, 1.0], "fr-jura": [46.2, 6.0], "fr-corse": [42.15, 9.1],
  "fr-paris": [49.2, 2.5],
  "it-abr": [42.4, 13.0], "it-pie": [44.8, 8.0], "it-tus": [43.4, 11.2], "it-ne": [46.1, 11.8], "it-ven": [45.5, 11.5], "it-lom": [45.6, 9.6],
  "it-emi": [44.5, 11.2], "it-south": [41.0, 15.6], "it-isl": [38.6, 11.5],
  "es-cyl": [41.65, -4.4], "es-rioja": [42.6, -2.4], "es-cat": [41.5, 1.6], "es-gal": [42.5, -8.3], "es-and": [37.0, -5.2], "es-mad": [39.6, -3.6],
  "es-val": [38.9, -1.0], "es-ara": [41.6, -1.0], "es-isl": [33.5, -4.0],
  "us-nc": [38.4, -122.5], "us-cc": [35.3, -120.6], "us-so": [33.9, -117.6], "us-in": [38.3, -121.0], "us-or": [45.2, -122.9], "us-wa": [46.6, -120.0],
  "us-ny": [42.0, -75.5], "us-east": [38.6, -77.8], "us-tx": [30.8, -98.2],
  "ar-uco": [-33.6, -69.2], "ar-men": [-33.0, -68.8], "ar-sj": [-30.3, -68.0], "ar-north": [-25.5, -65.8], "ar-pat": [-39.5, -68.2], "ar-ba": [-34.0, -61.5],
  "cl-north": [-31.0, -71.0], "cl-coast": [-33.4, -71.5], "cl-mai": [-33.6, -70.6], "cl-rap": [-34.5, -71.1], "cl-maule": [-35.3, -71.6], "cl-south": [-37.5, -72.5],
  "au-sa": [-34.6, 138.8], "au-vic": [-37.4, 145.0], "au-nsw": [-33.5, 150.5], "au-wa": [-32.5, 115.8], "au-tas": [-42.0, 147.0], "au-qld": [-27.0, 152.0],
  "de-mosel": [49.9, 6.9], "de-rhine": [49.9, 8.0], "de-pfalz": [49.35, 8.15], "de-baden": [48.4, 8.6], "de-franken": [49.8, 10.4], "de-ahr": [50.6, 6.9],
  "de-east": [52.0, 12.5],
  "pt-vv": [41.6, -8.4], "pt-douro": [41.2, -7.6], "pt-centre": [40.5, -8.2], "pt-lis": [38.9, -9.0], "pt-alen": [38.5, -7.8], "pt-alg": [37.1, -8.2],
  "pt-isl": [34.5, -21.0],
  "za-stel": [-33.85, 18.9], "za-cpt": [-33.95, 18.5], "za-swart": [-33.2, 18.7], "za-coast": [-34.3, 19.3], "za-breede": [-33.8, 19.8], "za-north": [-26.5, 28.5],
  "ca-bc": [49.6, -121.0], "ca-on": [43.6, -79.6], "ca-east": [46.0, -70.0],
  "nz-north": [-39.5, 176.0], "nz-marl": [-41.5, 173.5], "nz-south": [-44.0, 170.5],
};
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
  Argentina: {
    malbec: "ar-men,ar-uco,ar-sj,ar-north", cab: "ar-men,ar-uco", cabfranc: "ar-uco,ar-men", syrah: "ar-sj,ar-men", pinot: "ar-pat,ar-uco",
    chardonnay: "ar-uco,ar-men,ar-pat", sauvblanc: "ar-uco,ar-pat", tannat: "ar-north", merlot: "ar-pat,ar-men", sparkling: "ar-uco,ar-men",
    rose: "ar-uco,ar-men", viognier: "ar-sj,ar-men",
  },
  Chile: {
    cab: "cl-mai,cl-rap", carmenere: "cl-rap,cl-mai,cl-maule", merlot: "cl-rap,cl-maule", syrah: "cl-rap,cl-north,cl-coast", carignan: "cl-maule",
    pinot: "cl-coast,cl-south", chardonnay: "cl-coast,cl-north", sauvblanc: "cl-coast,cl-north",
    malbec: "cl-maule,cl-rap", cabfranc: "cl-rap,cl-mai", rose: "cl-rap,cl-coast", sparkling: "cl-coast",
  },
  Australia: {
    syrah: "au-sa,au-vic,au-nsw,au-wa", cab: "au-sa,au-wa", grenache: "au-sa", merlot: "au-wa,au-sa", pinot: "au-vic,au-tas,au-sa",
    chardonnay: "au-wa,au-vic,au-tas,au-nsw,au-sa", riesling: "au-sa,au-wa,au-tas", sauvblanc: "au-sa,au-wa", sparkling: "au-tas,au-vic",
    viognier: "au-vic,au-nsw", tempranillo: "au-sa,au-vic", rose: "au-sa,au-vic", pinotgrigio: "au-vic,au-sa,au-tas",
  },
  Germany: {
    riesling: "de-mosel,de-rhine,de-pfalz,de-franken,de-baden", pinot: "de-baden,de-ahr,de-pfalz,de-rhine",
    chardonnay: "de-baden,de-pfalz", gewurz: "de-pfalz,de-baden", sauvblanc: "de-pfalz,de-rhine", sparkling: "de-rhine,de-pfalz,de-mosel",
    rose: "de-pfalz,de-baden,de-ahr",
  },
  Portugal: {
    touriga: "pt-douro,pt-centre,pt-alen", port: "pt-douro", albarino: "pt-vv", sparkling: "pt-centre,pt-vv", rose: "pt-douro,pt-alen,pt-lis",
    syrah: "pt-alen,pt-lis", cab: "pt-alen,pt-lis", moscato: "pt-lis",
  },
  "South Africa": {
    chenin: "za-swart,za-stel,za-cpt,za-breede", cab: "za-stel,za-cpt", pinotage: "za-stel,za-swart", syrah: "za-swart,za-stel",
    pinot: "za-coast", chardonnay: "za-coast,za-stel,za-breede", sauvblanc: "za-cpt,za-coast,za-stel", merlot: "za-stel,za-cpt",
    cabfranc: "za-stel", grenache: "za-swart", sparkling: "za-stel,za-breede", rose: "za-stel,za-swart",
  },
  Canada: {
    riesling: "ca-on,ca-bc", cabfranc: "ca-on,ca-bc", pinot: "ca-on,ca-bc", chardonnay: "ca-on,ca-bc", merlot: "ca-bc", syrah: "ca-bc",
    cab: "ca-bc", pinotgrigio: "ca-bc,ca-on", gewurz: "ca-bc,ca-on", sparkling: "ca-on,ca-bc", rose: "ca-bc,ca-on", sauvblanc: "ca-bc,ca-on",
  },
  "New Zealand": {
    sauvblanc: "nz-marl,nz-north", pinot: "nz-south,nz-marl,nz-north", chardonnay: "nz-north,nz-marl", syrah: "nz-north", merlot: "nz-north",
    cab: "nz-north", riesling: "nz-south,nz-marl", pinotgrigio: "nz-marl", gewurz: "nz-north,nz-marl", sparkling: "nz-marl",
    rose: "nz-north,nz-marl", viognier: "nz-north",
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
  touriga: ["Portugal"], carmenere: ["Chile", "cl-rap"], pinotage: ["South Africa", "za-stel"], sauvblanc: ["New Zealand"], chardonnay: ["France", "fr-bur"], riesling: ["Germany"],
  pinotgrigio: ["Italy", "it-ne"], gewurz: ["France", "fr-als"], chenin: ["France", "fr-loire"], albarino: ["Spain", "es-gal"],
  assyrtiko: ["Greece"], gruner: ["Austria"], viognier: ["France", "fr-rhone"], rose: ["France", "fr-prov"],
  sparkling: ["France", "fr-cha"], prosecco: ["Italy", "it-ven"], moscato: ["Italy", "it-pie"], port: ["Portugal"],
};
export const globalHome = (kind: string): { country: string; area?: string } | null => {
  const g = GLOBAL[kind];
  return g ? { country: g[0], area: g[1] } : null;
};
