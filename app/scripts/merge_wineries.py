#!/usr/bin/env python3
"""Merge spellings of the same winery in public/data/wines.json, within one country:
"Yatir" / "Yatir Winery", "Galil Mountain" / "Galil Mountain Winery (יקב הרי גליל)",
"Vitkin" / "Vitkin-ויתקין". The kept spelling is the one with a Hebrew name if there is one
(so Hebrew search finds all of its wines), else the most common. Only the wines' winery index
changes; ids, names and barcodes stay. Run after building the list:

  python3 scripts/merge_wineries.py            # show what would merge
  python3 scripts/merge_wineries.py --write    # and save it
"""
import collections, json, re, sys, pathlib

P = pathlib.Path(__file__).resolve().parent.parent / "public/data/wines.json"
HEB = re.compile(r"[\u0590-\u05FF]")
# words that a winery's name may or may not carry
NOISE = r"\b(winery|wineries|wines|vineyards?|cellars?|estates?|bodegas?|weingut|the)\b"  # not Domaine/Château/Tenuta: those can be different estates


def base(name):
    s = re.sub(r"\([^)]*\)", " ", name)              # "(יקב הרי גליל)"
    s = re.sub(r"[-–]\s*[\u0590-\u05FF][^,]*$", " ", s)  # "Vitkin-ויתקין"
    s = s.lower().replace("’", "'").replace("&", " and ")
    s = re.sub(NOISE, " ", s)
    s = re.sub(r"[^\w']+", " ", s)
    return " ".join(s.split())


def main(write):
    d = json.loads(P.read_text())
    W, C = d["tables"]["winery"], d["cols"]
    uses = collections.Counter(zip(C["winery"], C["country"]))
    groups = collections.defaultdict(list)
    for (w, c), n in uses.items():
        b = base(W[w])
        if len(b) >= 3:  # "Les", "The": too short to say they're the same
            groups[(b, c)].append((w, n))
    remap, shown = {}, 0
    for (b, c), ws in groups.items():
        if len(ws) < 2:
            continue
        keep = max(ws, key=lambda x: (bool(HEB.search(W[x[0]])), x[1], -len(W[x[0]])))[0]
        for w, _ in ws:
            if w != keep:
                remap[(w, c)] = keep
        if "--all" in sys.argv or shown < 40 or d["tables"]["country"][c] == "Israel":
            print(f'{d["tables"]["country"][c]:<12} {W[keep]!r:<45} ← ' + ", ".join(repr(W[w]) for w, _ in ws if w != keep))
            shown += 1
    moved = sum(1 for w, c in zip(C["winery"], C["country"]) if (w, c) in remap)
    print(f"\n{len(remap)} spellings merged into others; {moved} wines change winery spelling.")
    if write:
        C["winery"] = [remap.get((w, c), w) for w, c in zip(C["winery"], C["country"])]
        P.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
        print("saved", P)


main("--write" in sys.argv)
