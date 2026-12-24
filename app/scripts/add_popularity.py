#!/usr/bin/env python3
"""Add how well known each wine is to public/data/wines.json: column "pop", from the number of
ratings the wine has in X-Wines (XWines_Full_21M_ratings.zip, same Drive folder as the wines),
as round(log2(1 + ratings)): 0 (none) to about 15 (27,000 ratings). Wines from other sources get 0.
The search uses it only to settle near ties (lib/matcher.ts).

  python3 app/scripts/add_popularity.py XWines_Full_21M_ratings.zip
"""
import collections
import csv
import io
import json
import math
import sys
import zipfile
from pathlib import Path

P = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
counts = collections.Counter()
with zipfile.ZipFile(sys.argv[1]) as z, z.open(z.namelist()[0]) as f:
    rows = csv.reader(io.TextIOWrapper(f, encoding="utf-8"))
    col = next(rows).index("WineID")
    for r in rows:
        counts[int(r[col])] += 1
d = json.loads(P.read_text())
C = d["cols"]
C["pop"] = [round(math.log2(1 + counts.get(i, 0))) if o == 0 else 0 for i, o in zip(C["id"], C["origin"])]
P.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
print(f"pop added: {sum(1 for x in C['pop'] if x)} of {len(C['pop'])} wines rated; max {max(C['pop'])}")
