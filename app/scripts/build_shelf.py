#!/usr/bin/env python3
"""Supermarket prices and kosher marks for the wine list: public/data/shelf.json.

Prices: Israel's big supermarket chains must publish their prices every day (the Food Law's price
transparency). github.com/Segalil/israeli-supermarket-prices (MIT) collects one file a day from the
chains' online stores. A product counts by its barcode (wines.json "barcodes"); each chain's price is the
newest one from the last DAYS days of files, so a product a chain stopped selling drops out.

Kosher, only where it is sure, never guessed:
  - the OU's kosher-for-Passover guide and Royal Wine's catalogue (origins 6 and 7: every wine is kosher);
  - a chain's product name, or the wine's own name, that says כשר / kosher;
  - Israeli wineries all of whose wines have been kosher for many years (KOSHER_WINERIES).

  python3 scripts/build_shelf.py /path/to/israeli-supermarket-prices/data
Run weekly by .github/workflows/shelf.yml.
"""
import csv, gzip, io, json, os, re, sys

OUT = "public/data/shelf.json"
BRANCHES = "scripts/data/branch_wines.csv.gz"
DAYS = 7
CHAINS = {"שופרסל": "Shufersal", "רמי לוי": "Rami Levy", "יוחננוף": "Yochananof", "אושר עד": "Osher Ad",
          "ויקטורי": "Victory", "יינות ביתן": "Yeinot Bitan", "חצי חינם": "Hatzi Hinam", "טיב טעם": "Tiv Taam"}
# Wholly kosher wineries, as the list spells them (Israel only). Wineries with a kosher line beside
# others (Pelter, Tulip's older vintages, Castel before 2003) are left out on purpose.
KOSHER_WINERIES = {"Recanati", "Carmel (יקבי כרמל)", "Barkan", "Teperberg", "Golan Heights Winery", "Dalton", "Tishbi",
                   "Psagot", "Binyamina", "Tabor", "Galil Mountain Winery (יקב הרי גליל)", "Jerusalem Wineries", "Segal's",
                   "Efrat", "Arza", "Hevron Heights Winery", "Shiloh Winery", "Yatir", "Hayotzer", "Ashbel"}
KOSHER_WORD = re.compile(r"כשר|\bkosher\b|\bcasher\b", re.I)


def ml_of(qty, unit):
    try: q = float(qty)
    except ValueError: return 0
    if "ליטר" in unit and "מיל" not in unit: q *= 1000
    return int(round(q)) if 100 <= q <= 6000 else 0


def main(data):
    d = json.load(open("public/data/wines.json")); C, T = d["cols"], d["tables"]
    ids = set(C["id"]); codes = d["barcodes"]
    files = sorted(f for f in os.listdir(data) if re.fullmatch(r"israeli_prices_\d{4}-\d\d-\d\d\.csv\.gz", f))[-DAYS:]
    chains = []
    best = {}  # (wine, chain) -> (date, price, ml)
    kosher = set()
    for f in files:
        day = f[15:25]
        for r in csv.DictReader(io.TextIOWrapper(gzip.open(os.path.join(data, f)), encoding="utf-8-sig")):
            wid = codes.get((r.get("ברקוד") or "").strip())
            if wid is None or wid not in ids: continue
            chain = CHAINS.get((r.get("רשת") or "").strip())
            try: price = round(float(r.get("מחיר (₪)") or 0), 2)
            except ValueError: continue
            if not chain or not 5 <= price <= 5000: continue
            if chain not in chains: chains.append(chain)
            k = (wid, chains.index(chain))
            if k not in best or best[k][0] <= day: best[k] = (day, price, ml_of(r.get("כמות") or "", r.get("יחידת מידה") or ""))
            if KOSHER_WORD.search(r.get("שם מוצר") or ""): kosher.add(wid)
    # Branch prices (scripts/fetch_branches.py): the typical price in a chain's branches, where it was
    # read, comes before the online store's, since that's what you pay in the shop.
    if os.path.exists(BRANCHES):
        for r in csv.DictReader(io.TextIOWrapper(gzip.open(BRANCHES), encoding="utf-8")):
            wid = codes.get(r["barcode"])
            chain = CHAINS.get(r["chain"])
            if wid is None or wid not in ids or not chain: continue
            if chain not in chains: chains.append(chain)
            best[(wid, chains.index(chain))] = (r["day"], float(r["median"]), ml_of(r["quantity"], r["unit"]))
            if KOSHER_WORD.search(r["name"]): kosher.add(wid)
    prices = {}
    for (wid, ch), (day, price, ml) in best.items():
        prices.setdefault(str(wid), []).append([ch, price, ml if ml and ml != 750 else 0, day])
    for v in prices.values(): v.sort(key=lambda p: p[1])

    for i, wid in enumerate(C["id"]):
        if (C["origin"][i] in (6, 7) or KOSHER_WORD.search(C["name"][i])
                or (T["country"][C["country"][i]] == "Israel" and T["winery"][C["winery"][i]] in KOSHER_WINERIES)):
            kosher.add(wid)
    days = [p[3] for v in prices.values() for p in v]
    out = {"updated": max(days) if days else "", "chains": chains, "prices": prices, "kosher": sorted(kosher)}
    json.dump(out, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"{OUT}: {len(prices)} wines with prices ({', '.join(chains)}), {len(kosher)} kosher, data of {out['updated']}")


if __name__ == "__main__":
    main(sys.argv[1])
