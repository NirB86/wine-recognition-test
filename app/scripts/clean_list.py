"""Clean wines in the list that came from shops and shoppers (every source but X-Wines).

Three steps, found on the AI reader test's misses (reports/20261231-list-clean):

1. Not wine: soup, jam, mineral water, liqueur, sangria, mulled wine, alcohol-free drinks filed as wine in
   Open Food Facts. Taken out, with their barcodes.
2. A name that says nothing ("2010", "Wein", "Vin"): the name becomes the wine's colour ("Château Dubory
   White"), so the screen never shows a bare year.
3. The same wine split between producer and name ("La | Mascota Malbec 2014" and "Mascota Vineyards | La
   Mascota Malbec", "lussac | Barbe Blanche" and "Château de Barbe Blanche | Lussac..."): when all the words
   of one, producer and name together, are the words of exactly one X-Wines wine of the same country and
   colour, the copy goes and its barcode points to that wine.

Wines people saved under a removed id keep their details in their own cellar; merged ids move (lib/moved.ts).

  python3 scripts/clean_list.py            # report
  python3 scripts/clean_list.py --write    # save public/data/wines.json
"""
import json, re, sys, unicodedata, collections

PATH = "public/data/wines.json"

NOT_WINE = re.compile(
    r"\b(zuppa|soupe?|suppe|erbsen|karotten|confiture|jelly|eau min[ée]rale|eau de vie|liqueur|licor|lik[öo]r|"
    r"sangria|gl[üu]hwein|vin chaud|tinto de verano|sirop|vinaigre|vinagre|aceto|essig|vinegar|juice|saft|"
    r"jus de|sans alcool|alkoholfrei|alcohol.?free|non.?alcoholic|0[,.]0 ?%?$|0[,.]0\b)", re.I)
# Israeli shops: Kiddush cups and glasses, wine fridges, grape juice (תירוש). Hebrew has no \b, so a word of its own.
NOT_WINE_HE = re.compile(r"(^|[\s+\d])(גביע|גביעי|גביעים|מקרר|תירוש)")

SAYS_NOTHING = {"wijn", "wein", "wine", "weisswein", "rotwein", "rosewein", "weiwein", "bouteille",
                "bottle", "cl", "ml", "l"}

FILLER = {"chateau", "domaine", "domaines", "bodegas", "bodega", "cantina", "cantine", "vina", "vinas", "the", "de", "du",
          "des", "la", "le", "les", "di", "del", "della", "dei", "da", "do", "d", "l", "winery", "wines", "wine", "estate",
          "vin", "vino", "vinho", "aoc", "aop", "doc", "docg", "igt", "igp", "ac", "dop", "and", "et", "y", "e", "maison",
          "cave", "caves", "vignobles", "weingut", "tenuta", "azienda", "agricola", "vineyards", "vineyard", "cellars",
          "sa", "sl", "gmbh", "spa", "srl", "bio", "organic", "rouge", "blanc", "rose", "red", "white", "tinto", "blanco",
          "rosso", "bianco", "rosado", "branco", "rotwein", "weisswein", "wein", "sec", "brut", "dry", "trocken"}

# Colour words: a name's colour must agree with the other wine's (a "Sancerre Red" is not the "Sancerre Blanc").
COLOURS = {"red": "Red", "rouge": "Red", "tinto": "Red", "rosso": "Red", "rotwein": "Red", "rot": "Red", "tinta": "Red",
           "white": "White", "blanc": "White", "blanco": "White", "bianco": "White", "branco": "White", "weisswein": "White",
           "weiss": "White", "rose": "Rosé", "rosado": "Rosé", "rosato": "Rosé", "chiaretto": "Rosé"}
COLOUR_WORDS = set(COLOURS)

COLOUR_NAME = {"Red": "Red", "White": "White", "Rosé": "Rosé", "Sparkling": "Sparkling", "Dessert": "Dessert",
               "Dessert/Port": "Dessert"}


# Hebrew words that say only colour, sweetness, size or kosher.
HE_FILL = {"אדום", "לבן", "רוזה", "ורוד", "יבש", "חצי", "מתוק", "מבעבע", "כשר", "לפסח", "יין", "יקב", "יקבי", "מל", "ליטר", "בקבוק"}


def he_content(name):
    return [w for w in re.findall(r"[\u05d0-\u05ea][\u05d0-\u05ea'\"]*", name) if w not in HE_FILL]


def words(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.findall(r"[a-z0-9]+", s)


def main(write):
    d = json.load(open(PATH)); C = d["cols"]; T = d["tables"]
    n = len(C["id"])
    winery = lambda i: T["winery"][C["winery"][i]]
    typ = lambda i: T["type"][C["type"][i]]
    country = lambda i: T["country"][C["country"][i]]
    shop = lambda i: C["origin"][i] != 0  # not X-Wines

    # 1. Not wine.
    gone = {i for i in range(n) if shop(i) and (NOT_WINE.search(C["name"][i]) or NOT_WINE_HE.search(C["name"][i]))}
    print(f"1. not wine: {len(gone)}")
    for i in sorted(gone)[:12]: print(f"     {winery(i)} | {C['name'][i]}")

    # 2. A name that says nothing.
    renamed = {}
    for i in range(n):
        if i in gone or not shop(i): continue
        ws = words(C["name"][i])
        if ws and all(w.isdigit() or w in SAYS_NOTHING for w in ws) and typ(i) in COLOUR_NAME and not he_content(C["name"][i]):
            renamed[i] = COLOUR_NAME[typ(i)]
    print(f"2. names that say nothing: {len(renamed)}")
    for i in list(renamed)[:12]: print(f"     {winery(i)} | {C['name'][i]!r} -> {renamed[i]!r}")

    # 3. The same wine with its words split differently between producer and name.
    # The producer's colour words count ("La Rose Perrière" is not "La Perrière"); the name's are compared apart.
    wfill = FILLER - COLOUR_WORDS
    def wkey(i): return frozenset(w for w in words(winery(i)) if not w.isdigit() and w not in wfill and len(w) > 1)
    def key(i):
        return wkey(i) | frozenset(w for w in words(C["name"][i]) if not w.isdigit() and w not in FILLER and len(w) > 1)
    def colour(i):
        named = {COLOURS[w] for w in words(C["name"][i]) if w in COLOURS}
        if len(named) == 1: return next(iter(named))
        return typ(i) if typ(i) in ("Red", "White", "Rosé", "Sparkling") else ""
    # A number that isn't a year ("Porto 10", "042 rosso"): an age or a lot, which the other wine may not share.
    odd_number = lambda i: any(w.isdigit() and not re.fullmatch(r"(19|20)\d\d", w) for w in words(C["name"][i]))
    grape_words = {w for g in T["grape"] for w in words(g)}
    # A supermarket name keeps the chain's Hebrew in brackets. Hebrew words the Latin reading didn't explain
    # ("גמלא סובניון בלנק" read only as "Gamla"; "ירדן סירה אלוני הבשן", a vineyard) say it's another wine:
    # such a name is never merged. "יקב X" may add the winery's own name.
    def unread_hebrew(i):
        he = re.findall(r"[\u05d0-\u05ea][\u05d0-\u05ea'\"]*", C["name"][i])
        if not he: return False
        content = he_content(C["name"][i])
        latin = [w for w in words(C["name"][i]) if not w.isdigit()]
        return len(content) > len(latin) + (1 if ("יקב" in he or "יקבי" in he) else 0)
    by = collections.defaultdict(list)
    for i in range(n):
        if not shop(i): by[key(i)].append(i)
    twin = {}
    for i in range(n):
        if i in gone or not shop(i): continue
        k = key(i)
        if len(k) < 2 or odd_number(i) or unread_hebrew(i): continue  # too little to tell wines apart
        ok = [j for j in by.get(k, [])
              if (not typ(i) or not typ(j) or typ(i) == typ(j)) and (not country(i) or not country(j) or country(i) == country(j))
              and (not colour(i) or not colour(j) or colour(i) == colour(j)) and wkey(j) <= k
              # No producer of its own ("La | Mascota Malbec"): the other's producer must be read in it, by a word
              # that isn't part of a grape's name ("Noir" of Pinot Noir).
              and (wkey(i) or any(w not in grape_words for w in wkey(j)))]
        if len(ok) == 1: twin[i] = ok[0]
    # A wine with a name that said nothing, whose producer has exactly one X-Wines wine of its colour: that wine.
    byw = collections.defaultdict(list)
    for i in range(n):
        if not shop(i) and wkey(i): byw[(wkey(i), typ(i))].append(i)
    for i in list(renamed):
        year_only = all(w.isdigit() for w in words(C["name"][i]))
        ok = byw.get((wkey(i), typ(i)), []) if wkey(i) and year_only else []
        if len(ok) == 1 and i not in twin: twin[i] = ok[0]; del renamed[i]
    print(f"3. copies of an X-Wines wine: {len(twin)} (names left as the colour: {len(renamed)})")
    for i, j in list(twin.items())[:int(__import__("os").environ.get("SHOW", 25))]: print(f"     {winery(i)} | {C['name'][i]}  ->  {winery(j)} | {C['name'][j]}")

    if not write: return
    if not (gone or twin or renamed): print("nothing to change: file left as it is"); return  # a rewrite would make every phone download the list again
    ids = {C["id"][i]: C["id"][j] for i, j in twin.items()}
    dropped = {C["id"][i] for i in gone}
    d["barcodes"] = {code: ids.get(wid, wid) for code, wid in d["barcodes"].items() if wid not in dropped}
    d["moved"] = {**d.get("moved", {}), **{str(k): v for k, v in ids.items()}}
    for i, name in renamed.items(): C["name"][i] = name
    keep = [i for i in range(n) if i not in gone and i not in twin]
    for col, vals in C.items(): C[col] = [vals[i] for i in keep]
    d["count"] = len(keep)
    json.dump(d, open(PATH, "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"saved: {len(keep)} wines ({len(gone)} not wine out, {len(twin)} copies merged, {len(renamed)} renamed)")


if __name__ == "__main__":
    main("--write" in sys.argv)
