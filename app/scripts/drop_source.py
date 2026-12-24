#!/usr/bin/env python3
"""Remove one source's wines from public/data/wines.json, keeping everything done to the list since
(winery spellings merged, ids unchanged), and drop the names only those wines used.

  python3 app/scripts/drop_source.py "Wine Enthusiast"

Wines people already saved keep their own copy of the details, so nothing disappears from anyone's
cellar; the wine just stops coming up in search and scans.
"""
import json
import sys
from pathlib import Path

P = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
d = json.loads(P.read_text())
C, T = d["cols"], d["tables"]
origin = d["origins"].index(sys.argv[1])
keep = [i for i, o in enumerate(C["origin"]) if o != origin]
gone = len(C["id"]) - len(keep)
for k in C:
    C[k] = [C[k][i] for i in keep]

# Tables: keep only what a remaining wine points at, in the same order (X-Wines names keep their place).
LISTS = {"grapes": "grape", "food": "food"}
SINGLE = {k: k for k in ("winery", "region", "country", "type", "body", "acidity", "elaborate")}
used = {t: set() for t in T}
for col, t in SINGLE.items():
    used[t].update(v for v in C[col] if v is not None)
for col, t in LISTS.items():
    for vs in C[col]:
        used[t].update(vs)
used["country"].update(c for r, c in enumerate(d["regionCountry"]) if r in used["region"])
remap = {}
for t, items in T.items():
    old = [i for i in range(len(items)) if i in used[t]]
    remap[t] = {o: n for n, o in enumerate(old)}
    T[t] = [items[i] for i in old]
for col, t in SINGLE.items():
    C[col] = [remap[t][v] if v is not None else None for v in C[col]]
for col, t in LISTS.items():
    C[col] = [[remap[t][v] for v in vs] for vs in C[col]]
d["regionCountry"] = [remap["country"][c] for r, c in enumerate(d["regionCountry"]) if r in remap["region"]]
ids = set(C["id"])
d["barcodes"] = {b: i for b, i in d.get("barcodes", {}).items() if i in ids}
d["count"] = len(C["id"])
d["source"] = "; ".join(s for s in d["source"].split("; ") if not s.startswith(sys.argv[1]))
P.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
print(f"removed {gone} {sys.argv[1]} wines; {d['count']} left; {P.stat().st_size / 1e6:.1f} MB")
