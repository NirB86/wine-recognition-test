#!/usr/bin/env python3
"""Add how highly wine drinkers rate each wine to public/data/wines.json: column "q", the wine's mean
rating in X-Wines (XWines_Full_21M_ratings.zip, same Drive folder as the wines) pulled toward the
mean of all ratings for a wine with few ratings (a Bayesian average, 25 ratings' weight), times 100:
465 is 4.65 of 5. 0 for a wine with fewer than 20 ratings, or from another source. The sommelier
uses it for a region's stars ("In Burgundy, you have to try...").

  python3 app/scripts/add_quality.py XWines_Full_21M_ratings.zip
"""
import collections
import csv
import io
import json
import sys
import zipfile
from pathlib import Path

P = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
K, MIN = 25, 20
total, n = collections.defaultdict(float), collections.Counter()
with zipfile.ZipFile(sys.argv[1]) as z, z.open(z.namelist()[0]) as f:
    rows = csv.reader(io.TextIOWrapper(f, encoding="utf-8"))
    head = next(rows)
    w, r = head.index("WineID"), head.index("Rating")
    for row in rows:
        total[int(row[w])] += float(row[r])
        n[int(row[w])] += 1
mean = sum(total.values()) / sum(n.values())
d = json.loads(P.read_text())
C = d["cols"]
C["q"] = [round((total[i] + K * mean) / (n[i] + K) * 100) if o == 0 and n[i] >= MIN else 0 for i, o in zip(C["id"], C["origin"])]
P.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
print(f"q added: {sum(1 for x in C['q'] if x)} of {len(C['q'])} wines; mean of all ratings {mean:.3f}")
