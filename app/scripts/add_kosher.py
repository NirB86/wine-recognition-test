#!/usr/bin/env python3
"""Add the kosher wines of the OU's Passover guide (scripts/kosher_wines.tsv, made by kosher_list.py) as their own source.

A producer the list already has keeps the list's spelling and country, so its wines sit together;
a wine the list already has (same producer, same name) is left out. Only names, and a colour or grape
when the name says it. Remove them again with `python3 scripts/drop_source.py "OU Passover guide"`.

  python3 scripts/add_kosher.py
"""
import collections, csv, json, re, unicodedata, zlib
from pathlib import Path

P = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
SRC = "OU Passover guide"
d = json.loads(P.read_text()); C, T = d["cols"], d["tables"]
while len(d["origins"]) < 4: d["origins"].append("Shared in the app (not in this file)")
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
for r in csv.DictReader(open(Path(__file__).with_name("kosher_wines.tsv"), encoding="utf-8"), delimiter="\t"):
    k = wkey(r["winery"])
    name = r["name"].strip()
    # "Herzog" + "Herzog Cabernet" reads twice on the card: drop the producer from the start of the name.
    if norm(name).startswith(norm(r["winery"]) + " "): name = name[len(r["winery"]):].strip(" -")
    if not k or (k, norm(name)) in have: continue
    have.add((k, norm(name)))
    winery = spell.get(k, r["winery"])
    if k in spell: matched += 1
    country = countries[k].most_common(1)[0][0] if k in countries else unknown
    h = zlib.crc32(f"ou|{winery}|{name}".encode()) % 800_000_000 + 10_000_000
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
print(f"added {added} kosher wines ({matched} from producers the list already had); now {d['count']} wines")
