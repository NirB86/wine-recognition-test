#!/usr/bin/env python3
"""Add kosher wine lists as their own sources: the OU's Passover guide (scripts/kosher_wines.tsv, made by kosher_list.py)
and Royal Wine's catalogue (scripts/royal_wines.tsv, made by royal_list.py).

A producer the list already has keeps the list's spelling and country, so its wines sit together;
a wine the list already has (same producer, same name) is left out. Only names, and a colour or grape
when the name says it. Remove them again with `python3 scripts/drop_source.py "OU Passover guide"` (or "Royal Wine catalogue").

  python3 scripts/add_kosher.py                      # the OU guide, origin 6
  python3 scripts/add_kosher.py royal_wines.tsv "Royal Wine catalogue"   # origin 7
  python3 scripts/add_kosher.py wikidata_wines.tsv "Wikidata"             # origin 8 (any list: winery, name, type, grapes, country)
"""
import collections, csv, json, re, sys, unicodedata, zlib
from pathlib import Path

P = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
TSV, SRC = (sys.argv[1], sys.argv[2]) if len(sys.argv) == 3 else ("kosher_wines.tsv", "OU Passover guide")
d = json.loads(P.read_text()); C, T = d["cols"], d["tables"]
while len(d["origins"]) < 4: d["origins"].append("Shared in the app (not in this file)")
if SRC == "Royal Wine catalogue" and "OU Passover guide" not in d["origins"]: sys.exit("Add the OU guide first: the app credits origin 6 to it.")
if SRC not in d["origins"]: d["origins"].append(SRC)
origin = d["origins"].index(SRC)
fold = lambda s: "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)).lower()
norm = lambda s: " ".join(re.sub(r"[^0-9a-z]+", " ", fold(s)).split())
FILLER = {"winery", "wineries", "wines", "wine", "estate", "cellars", "cellar", "vineyards", "vineyard", "the", "and", "kosher"}


def wkey(name):
    """A producer's name without its Hebrew spelling and words like "Winery": "Carmel (יקבי כרמל)" -> "carmel"."""
    return " ".join(w for w in norm(re.sub(r"\(.*?\)", " ", name)).split() if w not in FILLER)


def tid(table, value):
    t = T[table]
    if value not in t:
        t.append(value)
        if table == "region": d["regionCountry"].append(None)
    return t.index(value)


# The list's own producers: their spelling, and the country most of their wines come from.
spell, countries = {}, collections.defaultdict(collections.Counter)
for i in range(len(C["id"])):
    w = T["winery"][C["winery"][i]]
    k = wkey(w)
    if not k: continue
    spell.setdefault(k, w)
    countries[k][C["country"][i]] += 1
have = {(wkey(T["winery"][C["winery"][i]]), norm(C["name"][i])) for i in range(len(C["id"]))}
used = set(C["id"])
unknown = tid("country", "")
added = matched = 0
for r in csv.DictReader(open(Path(__file__).with_name(TSV), encoding="utf-8"), delimiter="\t"):
    k = wkey(r["winery"])
    name = r["name"].strip()
    # "Herzog" + "Herzog Cabernet" reads twice on the card: drop the producer from the start of the name.
    if norm(name).startswith(norm(r["winery"]) + " "): name = name[len(r["winery"]):].strip(" -")
    if not k or (k, norm(name)) in have: continue
    have.add((k, norm(name)))
    winery = spell.get(k, r["winery"])
    if k in spell: matched += 1
    country = countries[k].most_common(1)[0][0] if k in countries else tid("country", r["country"]) if r.get("country") else unknown
    h = zlib.crc32(f"{'ou' if origin == 6 else 'rw' if origin == 7 else SRC}|{winery}|{name}".encode()) % 800_000_000 + 10_000_000
    while h in used: h += 1
    used.add(h)
    grapes = [g for g in (r["grapes"] or "").split(",") if g]
    for key, v in [("id", h), ("name", name), ("winery", tid("winery", winery)), ("region", tid("region", "")), ("country", country),
                   ("type", tid("type", r["type"])), ("grapes", [tid("grape", g) for g in grapes]), ("food", []), ("abv", None),
                   ("body", tid("body", "")), ("acidity", tid("acidity", "")),
                   ("elaborate", tid("elaborate", "Varietal/100%" if len(grapes) == 1 else "")), ("vintages", []),
                   ("origin", origin), ("pop", 0)]:
        C[key].append(v)
    added += 1
d["count"] = len(C["id"])
P.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
print(f"added {added} wines from {SRC} ({matched} from producers the list already had); now {d['count']} wines")
