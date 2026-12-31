#!/usr/bin/env python3
"""Add wines missing from the list, written by hand (scripts/israeli_wines.tsv), as their own source: mostly
well-known Israeli lines, and a few wines people scanned that the list lacked (country column set).

The list had only 246 Israeli wines; Carmel, the largest winery, had five. These rows are the lines
sold widely in Israel, written by hand: winery (as the list already spells it), name, region, colour,
grape when the name says it. No ratings, vintages or food: those come from use. Remove them again
with `python3 scripts/drop_source.py "Cépage Israeli list"`.

  python3 scripts/add_israeli.py
"""
import csv, json, unicodedata, re, zlib
from pathlib import Path

P = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
SRC = "Cépage Israeli list"
d = json.loads(P.read_text()); C, T = d["cols"], d["tables"]
# 3 is taken in the app by wines shared by people using it (community.sql), so this list is 4.
while len(d["origins"]) < 4: d["origins"].append("Shared in the app (not in this file)")
if SRC not in d["origins"]: d["origins"].append(SRC)
origin = d["origins"].index(SRC)
norm = lambda s: " ".join(re.sub(r"[^0-9a-z]+", " ", "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)).lower()).split())

def tid(table, value):
    t = T[table]
    if value not in t:
        t.append(value)
        if table == "region": d["regionCountry"].append(None)
    return t.index(value)

used = set(C["id"])
have = {(T["winery"][C["winery"][i]], norm(C["name"][i])) for i in range(len(C["id"]))}
israel = T["country"].index("Israel")
added = 0
for r in csv.DictReader(open(Path(__file__).with_name("israeli_wines.tsv"), encoding="utf-8"), delimiter="\t"):
    if (r["winery"], norm(r["name"])) in have: continue
    h = zlib.crc32(f"il|{r['winery']}|{r['name']}".encode()) % 800_000_000 + 10_000_000
    while h in used: h += 1
    used.add(h)
    # An optional country column: blank is Israel; "-" when the label doesn't say (Ashbel).
    ctry = (r.get("country") or "").strip()
    country = israel if not ctry else tid("country", "" if ctry == "-" else ctry)
    reg = tid("region", r["region"])
    if r["region"] and d["regionCountry"][reg] is None: d["regionCountry"][reg] = country
    grapes = [g for g in r["grapes"].split(",") if g]
    for k, v in [("id", h), ("name", r["name"]), ("winery", tid("winery", r["winery"])), ("region", reg), ("country", country),
                 ("type", tid("type", r["type"])), ("grapes", [tid("grape", g) for g in grapes]), ("food", []), ("abv", None),
                 ("body", tid("body", "")), ("acidity", tid("acidity", "")),
                 ("elaborate", tid("elaborate", "Varietal/100%" if len(grapes) == 1 else "")), ("vintages", []),
                 ("origin", origin), ("pop", 0), ("q", 0)]:
        C[k].append(v)
    added += 1
d["count"] = len(C["id"])
P.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
print("added", added, "Israeli wines; now", sum(1 for c in C["country"] if c == israel))
