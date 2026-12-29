#!/usr/bin/env python3
"""Join the kosher lists' wines (origins 6 and 7, scripts/add_kosher.py) to the rest of the list.

1. Producers: a producer the list already has under another spelling ("Celler de Capçanes" / "Capçanes",
   "Yekev Tura" / "Tura (טורא)") takes that spelling and, when the kosher list didn't say, its country.
2. Wines: the same wine twice under one producer (the names match once the producer's name, years,
   sizes and filler are left out, and the colours agree) becomes one. The one kept is the one with the
   most facts (not a kosher-list copy when there's another); its barcodes and links move with it.

  python3 scripts/merge_kosher_twins.py            # report
  python3 scripts/merge_kosher_twins.py --write    # save public/data/wines.json
"""
import collections, json, re, sys, unicodedata

PATH = "public/data/wines.json"
KOSHER = {6, 7}
FILLER = {"chateau", "domaine", "domaines", "bodegas", "bodega", "cantina", "cantine", "vina", "the", "de", "du", "des", "la", "le",
          "les", "di", "del", "della", "dei", "da", "do", "winery", "wineries", "wines", "estate", "estates", "vin", "vino", "wine",
          "aoc", "aop", "doc", "docg", "igt", "igp", "and", "et", "y", "e", "cellars", "cellar", "celler", "vineyards", "vineyard",
          "yekev", "yekevei", "yikvei", "kosher", "s", "mevushal", "mev", "750ml", "ml", "cl", "nv", "by"}
SAME = {"rose": "rose", "rosado": "rose", "rosato": "rose", "sauv": "sauvignon", "cab": "cabernet", "chard": "chardonnay",
        "shiraz": "syrah", "coll": "collection", "res": "reserve", "reserva": "reserve", "riserva": "reserve"}


def words(s):
    s = re.sub(r"\([^)]*\)|[\u0590-\u05FF]+", " ", s or "")  # Hebrew spellings in brackets: "Tura (טורא)"
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower().replace("'", "")
    return [SAME.get(t, t) for t in re.findall(r"[a-z0-9]+", s)]


def main(write):
    d = json.load(open(PATH)); C, T = d["cols"], d["tables"]
    n = len(C["id"]); W = T["winery"]
    wkey = lambda w: " ".join(t for t in words(W[w]) if t not in FILLER)
    unknown = T["country"].index("") if "" in T["country"] else None

    # 1. producers. The list's own spelling per key: the most used, by country.
    own = collections.defaultdict(collections.Counter)  # key -> Counter((winery index, country))
    for i in range(n):
        if C["origin"][i] not in KOSHER and wkey(C["winery"][i]):
            own[wkey(C["winery"][i])][(C["winery"][i], C["country"][i])] += 1
    renamed = recountried = 0
    for i in range(n):
        if C["origin"][i] not in KOSHER: continue
        k = wkey(C["winery"][i])
        if not k or k not in own: continue
        countries = {c for (_, c) in own[k]}
        here = C["country"][i]
        if here == unknown and len(countries - {unknown}) == 1:
            here = next(iter(countries - {unknown})); C["country"][i] = here; recountried += 1
        spell = [w for (w, c), _ in own[k].most_common() if c == here]
        if spell and spell[0] != C["winery"][i]:
            C["winery"][i] = spell[0]; renamed += 1
    print(f"producers: {renamed} kosher wines take the list's spelling, {recountried} get the producer's country")

    # 2. twin wines under one producer
    colour = lambda i: T["type"][C["type"][i]].split("/")[0]
    def nkey(i):
        drop = FILLER | set(words(W[C["winery"][i]]))
        return frozenset(t for t in words(C["name"][i]) if not re.fullmatch(r"(19|20)\d\d", t) and t not in drop)
    facts = lambda i: (C["origin"][i] not in KOSHER, C["pop"][i] or 0, len(C["grapes"][i]) + bool(colour(i)) + (C["region"][i] != 0), -C["origin"][i])
    groups = collections.defaultdict(list)
    for i in range(n):
        k = nkey(i)
        if k: groups[(wkey(C["winery"][i]), k)].append(i)
    twin = {}
    for (wk, nk), ix in groups.items():
        if len(ix) < 2 or not wk or not any(C["origin"][i] in KOSHER for i in ix): continue
        for col in {colour(i) for i in ix if colour(i)} or {""}:
            same = [i for i in ix if colour(i) in (col, "")]
            if len(same) < 2: continue
            keep = max(same, key=facts)
            for i in same:
                if i != keep and i not in twin and C["origin"][i] in KOSHER: twin[i] = keep
    print(f"wines: {len(twin)} kosher-list copies merge into another wine")
    for i, j in list(twin.items())[:25]:
        print(f"  {W[C['winery'][i]]} | {C['name'][i]}  ->  {W[C['winery'][j]]} | {C['name'][j]} [origin {C['origin'][j]}]")
    if not write: return
    ids = {C["id"][i]: C["id"][j] for i, j in twin.items()}
    d["barcodes"] = {code: ids.get(wid, wid) for code, wid in d["barcodes"].items()}
    d["moved"] = {**d.get("moved", {}), **{str(k): v for k, v in ids.items()}}
    keep = [i for i in range(n) if i not in twin]
    for col, vals in C.items(): C[col] = [vals[i] for i in keep]
    d["count"] = len(keep)
    json.dump(d, open(PATH, "w"), ensure_ascii=False, separators=(",", ":"))
    print("saved:", len(keep), "wines")


if __name__ == "__main__":
    main("--write" in sys.argv)
