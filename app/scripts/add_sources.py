#!/usr/bin/env python3
"""Add wines from more open sources to public/data/wines.json, after X-Wines:

  1. Open Food Facts wines (ODbL, credit "Open Food Facts"), filtered from the full product export:
     python3 app/scripts/add_sources.py --off-filter wines.tsv   (streams the 1.5 GB export)
  2. Only if asked: Wine Enthusiast reviews (winemag-data-130k-v2.csv, Kaggle / TidyTuesday 2019,
     CC BY-NC-SA 4.0: NON-COMMERCIAL use only). Left out of the app since 24 Dec 2026 so the list can
     be used commercially. Only facts are taken: winery, wine name, grape, region, country, vintages.

  python3 app/scripts/add_sources.py wines.tsv
  python3 app/scripts/add_sources.py wines.tsv --non-commercial-wine-enthusiast winemag-data-130k-v2.csv

Wines already in X-Wines are skipped (same winery, and the name's distinctive words already in one
of its wines). Each added wine gets a fixed id from a hash of its source and name, so keys in
people's collections stay the same when the file is built again. Running it again first drops
the rows it added last time.
"""
import collections
import csv
import gzip
import io
import json
import re
import sys
import unicodedata
import urllib.request
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
OFF_URL = "https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.gz"
csv.field_size_limit(10**9)

WE_FLAG = "--non-commercial-wine-enthusiast"
WE_CSV = sys.argv[sys.argv.index(WE_FLAG) + 1] if WE_FLAG in sys.argv else None
OFF_TSV = sys.argv[1]

if sys.argv[1:2] == ["--off-filter"]:
    keep = ["code", "product_name", "brands", "categories_tags", "origins", "countries_en"]
    with urllib.request.urlopen(OFF_URL, timeout=600) as r, open(sys.argv[2], "w", newline="") as out:
        w = csv.writer(out, delimiter="\t")
        w.writerow(keep)
        rows = csv.DictReader(io.TextIOWrapper(gzip.GzipFile(fileobj=r), encoding="utf-8", errors="replace", newline=""), delimiter="\t")
        for row in rows:
            cats = row.get("categories_tags") or ""
            if "en:wines" in cats and "vinegar" not in cats:
                w.writerow([(row.get(c) or "").replace("\t", " ").replace("\n", " ") for c in keep])
    sys.exit()

ORIGIN = ["X-Wines", "Wine Enthusiast", "Open Food Facts"]
STOP = set("de des du la le les l d di del della dei da do dos das y e et and the of von vom der den st san santa".split())
GENERIC = set("""reserva riserva reserve gran crianza classico superiore seleccion selection selezione especial special
  cuvee vieilles vignes old vine vines estate premier cru private limited edition single vineyard barrel select family
  doc docg aoc aop igt igp vino vin wine winery bodega bodegas cantina chateau domaine tenuta azienda agricola weingut
  quinta fattoria red white rose rosso bianco rosato tinto blanco rosado rouge blanc brut sec dry denominazione origini
  controllata garantita indicazione geografica tipica protetta protegee dop qualitatswein""".split())
COUNTRY = {"US": "United States", "England": "United Kingdom", "Macedonia": "North Macedonia"}
OFF_COUNTRY = {"france": "France", "italy": "Italy", "italie": "Italy", "italia": "Italy", "spain": "Spain", "espagne": "Spain",
               "espana": "Spain", "germany": "Germany", "allemagne": "Germany", "portugal": "Portugal", "switzerland": "Switzerland",
               "suisse": "Switzerland", "austria": "Austria", "chile": "Chile", "chili": "Chile", "argentina": "Argentina",
               "argentine": "Argentina", "south africa": "South Africa", "afrique du sud": "South Africa", "australia": "Australia",
               "australie": "Australia", "new zealand": "New Zealand", "united states": "United States", "usa": "United States",
               "greece": "Greece", "grece": "Greece", "hungary": "Hungary", "romania": "Romania", "georgia": "Georgia",
               "moldova": "Moldova", "israel": "Israel", "lebanon": "Lebanon", "liban": "Lebanon", "uruguay": "Uruguay"}
HOME_MARKETS = {"France", "Italy", "Spain", "Germany", "Portugal", "Switzerland", "Austria"}


def norm(s):
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return " ".join(re.sub(r"[^0-9a-z]+", " ", s).split())


def toks(s):
    return {t for t in norm(s).split() if t not in STOP}


data = json.loads(OUT.read_text())
T, C = data["tables"], data["cols"]
n0 = data.get("xwinesCount", data["count"])
if "origin" in C:  # drop rows added by an earlier run
    for k in C:
        C[k] = C[k][:n0]
    data.pop("barcodes", None)
data["xwinesCount"] = n0
C["origin"] = [0] * n0
index = {k: {v: i for i, v in enumerate(items)} for k, items in T.items()}
data["regionCountry"] += [0] * (len(T["region"]) - len(data["regionCountry"]))


def tid(table, v):
    v = v or ""
    if v not in index[table]:
        index[table][v] = len(T[table])
        T[table].append(v)
        if table == "region":
            data["regionCountry"].append(0)
    return index[table][v]


# What X-Wines knows: wines per winery (as word sets), and each grape's usual colour.
by_winery = collections.defaultdict(list)
colour = collections.defaultdict(collections.Counter)
grape_by_norm = {norm(g): g for g in T["grape"]}
region_colour = collections.defaultdict(collections.Counter)
for i in range(n0):
    w = T["winery"][C["winery"][i]]
    region_colour[norm(T["region"][C["region"][i]])][T["type"][C["type"][i]]] += 1
    by_winery[norm(w)].append(toks(C["name"][i]) | toks(w))
    for g in C["grapes"][i]:
        colour[T["grape"][g]][T["type"][C["type"][i]]] += 1


def known(winery, *names):
    w = norm(winery)
    if w not in by_winery:
        return False
    q = set().union(*(toks(n) for n in names)) - GENERIC - toks(winery)
    return not q or any(q <= ns for ns in by_winery[w])


used_ids = set(C["id"])


def stable_id(src, key):
    h = zlib.crc32(f"{src}|{key}".encode()) % 800_000_000 + 10_000_000  # above X-Wines' ids
    while h in used_ids:
        h += 1
    used_ids.add(h)
    return h


def grapes_and_type(variety, hint=""):
    v = variety or ""
    gs = [grape_by_norm[norm(p)] for p in re.split(r"[-/,]", v) if norm(p) in grape_by_norm]
    low = norm(f"{v} {hint}")
    if re.search(r"sparkling|champagne|cava|prosecco|cremant|spumante|sekt|petillant|mousseux", low): t = "Sparkling"
    elif re.search(r"\bport\b|porto|sherry|madeira|jerez|xeres|\bfino\b|manzanilla|oloroso|amontillado|marsala|vin doux naturel|muscat de", low): t = "Dessert/Port"
    elif re.search(r"\brose\b|rosado|rosato|\bblush\b", low): t = "Rosé"
    elif re.search(r"ice ?wine|sauternes|late harvest|dessert|sweet|moelleux|liquoreux", low): t = "Dessert"
    elif re.search(r"white|blanc|bianco|blanco|branco|weiss", low): t = "White"
    elif re.search(r"\bred\b|rouge|rosso|tinto|\brot", low): t = "Red"
    elif gs and colour[gs[0]]: t = colour[gs[0]].most_common(1)[0][0]
    else: t = "Red"
    return gs, t


added = collections.Counter()


def add(origin, key, name, winery, region, country, wtype, grapes, vintages):
    i = len(C["id"])
    C["id"].append(stable_id(origin, key))
    C["name"].append(name)
    C["winery"].append(tid("winery", winery))
    r = tid("region", region)
    C["region"].append(r)
    c = tid("country", country)
    if region and not data["regionCountry"][r]:
        data["regionCountry"][r] = c
    C["country"].append(c)
    C["type"].append(tid("type", wtype))
    C["grapes"].append([tid("grape", g) for g in grapes])
    C["food"].append([])
    C["abv"].append(None)
    C["body"].append(tid("body", ""))
    C["acidity"].append(tid("acidity", ""))
    C["elaborate"].append(tid("elaborate", ""))
    C["vintages"].append(sorted(vintages, reverse=True))
    C["origin"].append(origin)
    by_winery[norm(winery)].append(toks(name) | toks(winery))
    added[ORIGIN[origin]] += 1
    return i


# 1. Wine Enthusiast (only with WE_FLAG: non-commercial licence): one wine per winery + name + grape.
we = collections.OrderedDict()
for r in (csv.DictReader(open(WE_CSV, encoding="utf-8")) if WE_CSV else []):
    if not r["winery"].strip():
        continue
    k = (norm(r["winery"]), norm(r["designation"]), norm(r["variety"]))
    e = we.setdefault(k, {"r": r, "years": set()})
    m = re.search(r"\b(19[5-9]\d|20[0-2]\d)\b", r["title"] or "")
    if m:
        e["years"].add(int(m.group(1)))
for k, e in we.items():
    r = e["r"]
    d, v = (r["designation"] or "").strip(), (r["variety"] or "").strip()
    name = d if not v or norm(v) in norm(d) or norm(v) in GENERIC else f"{d} {v}".strip() if d else v
    if not name or known(r["winery"], d, v):
        continue
    gs, t = grapes_and_type(v, d)
    add(1, "|".join(k), name, r["winery"].strip(), (r["region_1"] or r["province"] or "").strip(),
        COUNTRY.get(r["country"], r["country"]), t, gs, e["years"])

# 2. Open Food Facts: branded wines with a name; barcode kept for later barcode scanning.
APPELLATIONS = [rg for rg, c in region_colour.items() if len(rg) >= 4 and sum(c.values()) >= 5]
barcodes = {}
seen = set()
fallback = 0
for r in csv.DictReader(open(OFF_TSV, encoding="utf-8"), delimiter="\t"):
    brand = (r["brands"] or "").split(",")[0].strip()
    name = re.sub(r"\s+", " ", r["product_name"] or "").strip()
    if not brand or not name or len(name) > 90:
        continue
    if re.search(r"0[,.]0 ?%|cooking[- ]wine|vin de cuisine|vino da cucina|vino para cocinar|kochwein|alcohol[- ]free|non[- ]alcoholic|sans alcool|alkoholfrei|sin alcohol|analcolico|dealcoholi|desalcoolis|entalkoholisiert", f"{name} {r['categories_tags']}", re.I):
        continue  # alcohol-free drinks are not wines to taste
    name = re.sub(r"\s*\b\d+(?:[,.]\d+)?\s?(?:cl|ml|l|lt|litre|liter)\b\.?", "", name, flags=re.I).strip(" -–,")
    if norm(name).startswith(norm(brand)) and len(norm(name)) > len(norm(brand)):
        name = name[len(brand):].strip(" -–,") or name
    k = (norm(brand), norm(name))
    # A "brand" that is really a place or a grape (Chianti, Moscato d'Asti), or a name that is only label boilerplate.
    if norm(brand) in region_colour or norm(brand) in grape_by_norm or norm(brand) == norm(name) or not (toks(name) - GENERIC):
        continue
    if k in seen or known(brand, name):
        continue
    seen.add(k)
    origin = next((OFF_COUNTRY[norm(o)] for o in (r["origins"] or "").split(",") if norm(o) in OFF_COUNTRY), "")
    sold = [c.strip() for c in (r["countries_en"] or "").split(",") if c.strip()]
    country = origin or (sold[0] if len(sold) == 1 and sold[0] in HOME_MARKETS else "")
    cats = r["categories_tags"] or ""
    hint = " ".join(x for x, tag in [("red", "red-wines"), ("white", "white-wines"), ("rose", "rose-wines"),
                                     ("sparkling", "sparkling-wines"), ("champagne", "champagnes"), ("sweet", "sweet-wines")] if tag in cats)
    gs, t = grapes_and_type(name, hint)
    if not hint and not gs and t == "Red" and not re.search(r"\bred\b|rouge|rosso|tinto|\brot", norm(name)):
        # No colour words: the usual colour of an appellation named on the label (Chianti, Sancerre…).
        n = f" {norm(name)} "
        place = max((rg for rg in APPELLATIONS if f" {rg} " in n), key=len, default=None)
        if place: t = region_colour[place].most_common(1)[0][0]
        else:
            t = ""  # colour unknown: better blank than a guess (serving tips then default to red)
            fallback += 1
    years = {int(y) for y in re.findall(r"\b(19[5-9]\d|20[0-2]\d)\b", name)}
    i = add(2, r["code"], name, brand, "", country, t, gs, years)
    if (r["code"] or "").isdigit():
        barcodes[r["code"]] = C["id"][i]

data["count"] = len(C["id"])
data["origins"] = ORIGIN
data["barcodes"] = barcodes
data["source"] = "X-Wines Full 100K (de Azambuja, Morais & Filipe, BDCC 2023); " + ("Wine Enthusiast reviews (CC BY-NC-SA 4.0); " if WE_CSV else "") + "Open Food Facts (ODbL)"
OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
print(f"Open Food Facts wines with colour unknown: {fallback}")
print(f"{OUT}: {OUT.stat().st_size / 1e6:.1f} MB, {data['count']} wines; added {dict(added)}; {len(barcodes)} barcodes")
