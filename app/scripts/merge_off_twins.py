"""Merge Open Food Facts wines into their X-Wines twin.

An Open Food Facts wine (origin 2) is the same as an X-Wines wine when the producer is the same and the
names match once years, the producer's own name, the region and country, and filler ("AOC", "vin",
"de") are left out, and the type agrees (or one is unknown). Then the barcode points to the X-Wines
wine and the Open Food Facts copy is dropped: one wine in search and scans instead of two.

  python3 scripts/merge_off_twins.py            # report
  python3 scripts/merge_off_twins.py --write    # save public/data/wines.json
"""
import json, re, sys, unicodedata, collections

PATH = "public/data/wines.json"
FILLER = {"chateau", "domaine", "domaines", "bodegas", "bodega", "cantina", "cantine", "vina", "the", "de", "du", "des",
          "la", "le", "les", "di", "del", "della", "dei", "da", "do", "winery", "wines", "estate", "vin", "vino", "vinho",
          "wine", "aoc", "aop", "doc", "docg", "igt", "igp", "ac", "dop", "and", "et", "y", "e", "maison", "cave", "caves",
          "vignobles", "weingut", "tenuta", "azienda", "agricola", "s", "p", "a", "sa", "sl", "gmbh", "spa", "srl", "bio", "organic"}

def words(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.findall(r"[a-z0-9]+", s)

def main(write):
    d = json.load(open(PATH)); C = d["cols"]; T = d["tables"]
    n = len(C["id"])
    winery = lambda i: T["winery"][C["winery"][i]]
    place = lambda i: set(words(T["region"][C["region"][i]])) | set(words(T["country"][C["country"][i]]))
    def wkey(i):
        return " ".join(t for t in words(winery(i)) if t not in FILLER and not t.isdigit())
    def nkey(i):
        drop = FILLER | set(words(winery(i))) | place(i)
        return frozenset(t for t in words(C["name"][i]) if not t.isdigit() and t not in drop)
    by = collections.defaultdict(list)
    for i in range(n):
        if C["origin"][i] != 2 and wkey(i): by[(wkey(i), nkey(i))].append(i)
    twin = {}
    for i in range(n):
        if C["origin"][i] != 2 or not wkey(i): continue
        k = (wkey(i), nkey(i))
        if not k[1]: continue
        cands = [j for j in by.get(k, []) if C["type"][i] == C["type"][j] or "" in (T["type"][C["type"][i]] if "type" in T else "", T["type"][C["type"][j]] if "type" in T else "")]
        if len(cands) == 1: twin[i] = cands[0]  # several: not sure which
    print("twins", len(twin), "of", sum(1 for o in C["origin"] if o == 2), "Open Food Facts wines")
    for i, j in list(twin.items())[:15]:
        print(f"  {winery(i)} | {C['name'][i]}  ->  {winery(j)} | {C['name'][j]}")
    if not write: return twin
    ids = {C["id"][i]: C["id"][j] for i, j in twin.items()}
    d["barcodes"] = {code: ids.get(wid, wid) for code, wid in d["barcodes"].items()}
    # Old id -> the wine it became, so wines people saved under the old id move with them (lib/moved.ts).
    d["moved"] = {**d.get("moved", {}), **{str(k): v for k, v in ids.items()}}
    keep = [i for i in range(n) if i not in twin]
    for col, vals in C.items(): C[col] = [vals[i] for i in keep]
    d["count"] = len(keep)
    json.dump(d, open(PATH, "w"), ensure_ascii=False, separators=(",", ":"))
    print("saved:", len(keep), "wines;", len(d["moved"]), "ids moved in all")
    return twin

if __name__ == "__main__":
    main("--write" in sys.argv)
