#!/usr/bin/env python3
"""Branch prices of wines at Israel's big supermarket chains: scripts/data/branch_wines.csv.gz.

By the Food Law's price transparency, every chain publishes a full price file for every branch each
day. The online-store files (scripts/build_shelf.py, from github.com/Segalil/israeli-supermarket-prices)
are one store per chain and sell a few hundred wines; branches sell many more. This downloads the
PriceFull files of up to STORES branches per chain with il-supermarket-scraper (the open-source tool the
price repo uses), parses them with that repo's parser (MIT, cloned beside it), keeps the wines, and
writes per chain and barcode the typical (median) branch price, the lowest, and in how many branches.

Wines: a barcode the wine list knows, or a Hebrew product name that says wine or a grape (not vinegar,
juice or cooking wine). Unknown barcodes are kept too, so missing wines can be added to the list.

Some chains' sites refuse servers abroad: those are reported and skipped; the rest still count.
Run on GitHub's servers by .github/workflows/shelf.yml:
  python3 scripts/fetch_branches.py <israeli-supermarket-prices folder>
"""
import csv, glob, gzip, json, os, re, statistics, sys, datetime

CHAINS = {  # scraper key -> the chain's Hebrew name, as build_shelf.py knows it
    "SHUFERSAL": "שופרסל", "RAMI_LEVY": "רמי לוי", "YOHANANOF": "יוחננוף", "OSHER_AD": "אושר עד",
    "VICTORY_NEW_SOURCE": "ויקטורי", "YAYNO_BITAN_AND_CARREFOUR": "יינות ביתן", "HAZI_HINAM": "חצי חינם",
    "TIV_TAAM": "טיב טעם",
}
STORES = int(os.environ.get("BRANCH_STORES", "25"))
OUT = "scripts/data/branch_wines.csv.gz"
WINE = re.compile(r"(^|\s)יין(\s|$)|יינות|קברנה|מרלו|שרדונה|סוביניון|שיראז|סירה|מוסקטו|פינו(\s|$)|ריסלינג|רוזה|למברוסקו|קאווה|"
                  r"פרוסקו|שמפניה|גוורצטרמינר|מלבק|טמפרניו|זינפנדל|פטי ורדו|קריניאן|ויונייה|קיאנטי|ריוחה|בורדו|"
                  r"גרנאש|סנג'ובזה|קברנה פרנק|פורטו|מרסלה|שבלי|בוז'ולה")
NOT_WINE = re.compile(r"חומץ|גביע|מקרר|תירוש|כוס|כוסות|סבון|תחליב|מרכך|שמפו|נר |בושם|מיץ|לבישול|רוטב|ממרח|סוכריות|גומי|שוקולד|גבינ|עוגי|ריבה|תה |בירה|ערק|וודקה|ליקר|ברנדי|ג'ין|וויסקי|רום ")


def main(segalil):
    sys.path.insert(0, segalil)
    from israeli_prices.parser import parse_price_file
    from il_supermarket_scarper import ScarpingTask, FileTypesFilters
    from il_supermarket_scarper.utils import DumpFolderNames

    codes = json.load(open("public/data/wines.json"))["barcodes"]
    seen = {}  # (chain, barcode) -> {"name", "qty", "unit", "prices": [..]}
    for key, chain in CHAINS.items():
        try:
            t = ScarpingTask(enabled_scrapers=[key], files_types=[FileTypesFilters.PRICE_FULL_FILE.name],
                             multiprocessing=1, timeout_in_seconds=900)
            t.start(limit=STORES); t.join()
        except Exception as e:  # noqa: BLE001 - one chain failing doesn't stop the rest
            print(f"{chain}: download failed ({type(e).__name__}: {str(e)[:100]})")
        files = glob.glob(os.path.join("dumps", DumpFolderNames[key].value, "**", "PriceFull*"), recursive=True)
        wines = stores = 0
        for f in files:
            try: rows = parse_price_file(f, chain)
            except Exception: continue  # noqa: BLE001 - a broken file
            stores += 1
            for r in rows:
                code, name = (r.get("barcode") or "").strip(), (r.get("item_name") or "").strip()
                if not code: continue
                if code not in codes and not (WINE.search(name) and not NOT_WINE.search(name)): continue
                try: price = round(float(r.get("price") or 0), 2)
                except ValueError: continue
                if not 5 <= price <= 5000: continue
                s = seen.setdefault((chain, code), {"name": name, "qty": r.get("quantity") or "", "unit": r.get("unit_of_measure") or "", "prices": []})
                s["prices"].append(price)
                wines += 1
        print(f"{chain}: {stores} branch files, {wines} wine price lines")

    day = datetime.date.today().isoformat()
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with gzip.open(OUT, "wt", encoding="utf-8", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["day", "chain", "barcode", "name", "quantity", "unit", "median", "lowest", "branches", "known"])
        for (chain, code), s in sorted(seen.items()):
            p = s["prices"]
            w.writerow([day, chain, code, s["name"], s["qty"], s["unit"], round(statistics.median(p), 2), min(p), len(p), int(code in codes)])
    known = {c for (_, c) in seen if c in codes}
    print(f"{OUT}: {len(seen)} chain-wine rows, {len(known)} barcodes the wine list knows, "
          f"{len({c for (_, c) in seen}) - len(known)} it doesn't")


if __name__ == "__main__":
    main(sys.argv[1])
