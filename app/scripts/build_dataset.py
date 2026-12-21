#!/usr/bin/env python3
"""Convert the X-Wines Full 100K wine CSV into the compact file the app loads: public/data/wines.json.

  python app/scripts/build_dataset.py data/XWines_Full_100K_wines.csv

Columnar layout with lookup tables (wineries, regions, grapes, ...) so the file stays small;
the app's search worker expands it. Run get_data.py first to download the CSV.
"""
import ast
import json
import sys
from pathlib import Path

import pandas as pd

src = Path(sys.argv[1] if len(sys.argv) > 1 else "data/XWines_Full_100K_wines.csv")
out = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
df = pd.read_csv(src)


class Table:
    def __init__(self):
        self.items, self.index = [], {}

    def id(self, v):
        v = "" if pd.isna(v) else str(v)
        if v not in self.index:
            self.index[v] = len(self.items)
            self.items.append(v)
        return self.index[v]


def lst(v):
    try:
        x = ast.literal_eval(str(v))
        return list(x) if isinstance(x, (list, tuple)) else []
    except (ValueError, SyntaxError):
        return []


T = {k: Table() for k in ["winery", "region", "country", "type", "grape", "food", "body", "acidity", "elaborate"]}
cols = {k: [] for k in ["id", "name", "winery", "region", "country", "type", "grapes", "food", "abv", "body",
                        "acidity", "elaborate", "vintages"]}
regions_country = {}
for r in df.itertuples(index=False):
    cols["id"].append(int(r.WineID))
    cols["name"].append(str(r.WineName))
    cols["winery"].append(T["winery"].id(r.WineryName))
    cols["region"].append(T["region"].id(r.RegionName))
    cols["country"].append(T["country"].id(r.Country))
    regions_country[T["region"].id(r.RegionName)] = T["country"].id(r.Country)
    cols["type"].append(T["type"].id(r.Type))
    cols["grapes"].append([T["grape"].id(g) for g in lst(r.Grapes)])
    cols["food"].append([T["food"].id(g) for g in lst(r.Harmonize)])
    cols["abv"].append(None if pd.isna(r.ABV) else float(r.ABV))
    cols["body"].append(T["body"].id(r.Body))
    cols["acidity"].append(T["acidity"].id(r.Acidity))
    cols["elaborate"].append(T["elaborate"].id(r.Elaborate))
    vs = sorted({int(v) for v in lst(r.Vintages) if str(v).isdigit()}, reverse=True)
    cols["vintages"].append(vs)

data = {
    "source": "X-Wines Full 100K (de Azambuja, Morais & Filipe, BDCC 2023)",
    "count": len(df),
    "tables": {k: t.items for k, t in T.items()},
    "regionCountry": [regions_country.get(i, 0) for i in range(len(T["region"].items))],
    "cols": cols,
}
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
print(f"{out}: {out.stat().st_size / 1e6:.1f} MB, {len(df)} wines")
