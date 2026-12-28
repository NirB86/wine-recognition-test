"""Fix Open Food Facts wines whose "winery" is label text or a place, typed by shoppers.

In Open Food Facts (origin 2) the brand field often holds what the label says in big letters:
"Grand vin de Bordeaux", "Vin rouge", "Appellation Bordeaux Contrôlée", "Côte de Bourg". The real
producer, when there is one, is then in the name. For those wines:

- the name holds an estate ("Château Galet", "Domaine Vico"): it becomes the winery, and the place left
  in the old winery ("Bordeaux", "Corse") becomes the name;
- the name holds a brand or cuvée ("La Croix du Chevalier", "Terres d'Exception"): it becomes the winery;
- neither field holds a name, only places, grapes and colours ("Vin rouge | Bergerac", "vin d'Alsace |
  Pinot Noir"): the wine is taken out, with its barcode. It could never be told apart from others.

Champagne and Cava houses ("Champagne Taittinger", "Cava Rotxa") are names, and stay.

  python3 scripts/fix_off_labels.py            # report
  python3 scripts/fix_off_labels.py --write    # save public/data/wines.json
"""
import json, re, sys, unicodedata

PATH = "public/data/wines.json"
LABEL = re.compile(r"^(grand )?vin\b|^vino?\b|^vinho\b|appell?ation|contr[oô]l[ée]e?|\bproduit\b|^(red|white|ros[ée]) wine$|^wine$", re.I)
APPEL = re.compile(r"^(bordeaux|bourgogne|burgundy|c[oô]tes? d[eu]s? \w+|alsace|champagne|chianti|rioja|beaujolais|languedoc|pays d.oc|"
                   r"sancerre|chablis|muscadet|prosecco|cava|saint[- ]emilion|m[ée]doc|graves|entre[- ]deux[- ]mers|blaye|france)\b", re.I)
HOUSE = re.compile(r"^(champagne|cava) \w", re.I)  # "Champagne Taittinger": a house, not a place
ESTATE = re.compile(r"\b(ch[aâ]teau|cahteau|chateau|domaine|clos|mas|enclos|chatelaine)\b.*", re.I)
FILL = {"vin", "vino", "vinho", "wine", "grand", "de", "du", "des", "d", "la", "le", "les", "l", "appellation", "appelation",
        "controlee", "controle", "controlle", "aoc", "aop", "doc", "docg", "igp", "produit", "product", "france", "bio",
        "biologique", "origine", "superior", "ab", "qui", "contient", "sulfites", "recolte", "verre", "bib"}
COLOUR = {"rouge", "blanc", "rose", "red", "white", "tinto", "rosso", "bianco", "branco", "rood", "wit", "rotwein", "moelleux",
          "moulleux", "sec", "doux", "brut", "frizzante", "sweet", "dry", "jaune", "vieille", "vieilles", "vigne", "vignes",
          "premium", "reserve", "cru", "bourgeois", "superieur", "superiore", "classe", "naturel", "mesa", "argentinie"}

def words(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.findall(r"[a-z0-9]+", s)

SMALL = {"de", "du", "des", "la", "le", "les", "et", "d", "l", "of", "do", "da"}

def tidy(s, names=False):
    """Spacing, a trailing vintage or " - place", a word said twice; shouting or lowercase made Title Case."""
    s = re.sub(r"\s+", " ", re.sub(r"\s+-\s+.*$", "", s)).strip(" -,")
    s = re.sub(r"\s*\b(19|20)\d\d\b\s*$", "", s).strip()
    s = s.replace("\\'", "'").replace("Cahteau", "Château").replace("cahteau", "château")
    out = []
    for w in s.split():
        if out and out[-1].lower() == w.lower(): continue  # "Bordeaux Bordeaux"
        out.append(w)
    shout = s.isupper() or s.islower()
    def fix(k, w):
        if k and w.lower() in SMALL: return w.lower()
        if shout or (names and w.islower()): return w[:1].upper() + w[1:].lower()
        return w
    return " ".join(fix(k, w) for k, w in enumerate(out))

def place_left(w):
    """The old winery without its label words at either end: "Côte du Rhône", "Bordeaux supérieur", "Corse"."""
    t = [x for x in re.findall(r"[^\s()]+", w) if words(x) and not re.fullmatch(r"(19|20)\d\d", x)]
    inner = {"vin", "vino", "vinho", "appellation", "appelation", "controlee", "controle", "aoc", "aop", "doc", "docg", "igp", "bio", "biologique", "produit", "ab"}
    t = [x for x in t if not set(words(x)) <= inner]
    while t and set(words(t[0])) <= FILL | SMALL: t.pop(0)
    while t and set(words(t[-1])) <= FILL | SMALL: t.pop()
    return tidy(" ".join(t))

def main(write):
    d = json.load(open(PATH)); C = d["cols"]; T = d["tables"]
    n = len(C["id"])
    place_words = {t for r in T["region"] for t in words(r)} | {t for c in T["country"] for t in words(c)}
    grape_words = {t for g in T.get("grape", []) for t in words(g)}
    generic = FILL | COLOUR | place_words | grape_words
    places = {" ".join(words(r)) for r in T["region"] if r} | {" ".join(words(c)) for c in T["country"] if c}
    fixes, drops = {}, []
    for i in range(n):
        if C["origin"][i] != 2: continue
        w, name = T["winery"][C["winery"][i]], C["name"][i]
        if HOUSE.match(w): continue
        if not (LABEL.search(w) or " ".join(words(w)) in places or (APPEL.match(w) and len(w.split()) <= 5)): continue
        # What is left of the old winery once the label words go: the place ("Bordeaux", "Corse").
        rest = place_left(w)
        est = ESTATE.search(name)
        if est:
            fixes[i] = (tidy(est.group(0), True), rest or tidy(est.group(0), True))
        elif all(t in generic or t.isdigit() for t in words(name)) or re.fullmatch(r"(vin)?ho do porto", " ".join(words(name))):
            drops.append(i)
        else:
            fixes[i] = (tidy(name, True), rest or tidy(name, True))
    print(f"fixed {len(fixes)}, taken out {len(drops)}, of {sum(1 for o in C['origin'] if o == 2)} Open Food Facts wines")
    for i, (wn, nn) in fixes.items(): print(f"  {T['winery'][C['winery'][i]]} | {C['name'][i]}  ->  {wn} | {nn}")
    for i in drops: print(f"  OUT {T['winery'][C['winery'][i]]} | {C['name'][i]}")
    if not write: return
    index = {v: k for k, v in enumerate(T["winery"])}
    for i, (wn, nn) in fixes.items():
        if wn not in index: index[wn] = len(T["winery"]); T["winery"].append(wn)
        C["winery"][i] = index[wn]; C["name"][i] = nn
    gone = {C["id"][i] for i in drops}
    d["barcodes"] = {code: wid for code, wid in d["barcodes"].items() if wid not in gone}
    keep = [i for i in range(n) if i not in set(drops)]
    for col, vals in C.items(): C[col] = [vals[i] for i in keep]
    d["count"] = len(keep)
    json.dump(d, open(PATH, "w"), ensure_ascii=False, separators=(",", ":"))
    print("saved:", len(keep), "wines")

if __name__ == "__main__":
    main("--write" in sys.argv)
