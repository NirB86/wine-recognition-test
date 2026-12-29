#!/usr/bin/env python3
"""Read the wines of Royal Wine Corp. (the largest kosher wine importer) from its public sitemap into rows: producer and wine.

The site's robots.txt allows crawling; its wine pages are behind a bot check, so only the sitemap is read
(royalwine.com/wine-sitemap1.xml, wine-sitemap2.xml and brand-sitemap.xml, saved by hand or with curl).
A wine's address is its name: "tura-mountain-heights-cabernet-franc-750ml" -> Tura, "Mountain Heights Cabernet Franc".
The producer is the longest start of the address that is one of Royal's brands or a producer the wine list
already has; an address whose producer can't be told is left out. No other facts are taken.

  python3 scripts/royal_list.py wine-sitemap1.xml wine-sitemap2.xml brand-sitemap.xml > scripts/royal_wines.tsv
"""
import json, re, sys, unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from kosher_list import GRAPES, SPIRITS, colour, grapes_of  # noqa: E402

LIST = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
DROP = re.compile(r"^(\d+(ml|l|cl|oz|pk)?|ml|l|ou|p|kp|ok|mevushal|non|btl|bottle|bottles|can|cans|pack|magnum|gift|box|set|"
                  r"with|glasses?|mm|c|m|e|lit|pk|vintage|nv|kosher|nm|mv|mev|pvt|tw)$")
WORDS = {"sauv": "Sauvignon", "cab": "Cabernet", "chard": "Chardonnay", "sb": "Sauvignon Blanc", "gsm": "GSM", "sv": "SV",
         "lh": "Late Harvest", "dasti": "d'Asti", "dalba": "d'Alba", "cotes": "Côtes", "rose": "Rosé", "cote": "Côte", "dor": "d'Or",
         "coll": "Collection", "bl": "Blend", "lt": "Light", "ii": "II", "iii": "III", "usa": "USA"}
SMALL = {"de", "du", "des", "la", "le", "les", "di", "del", "della", "by", "and", "of", "the", "y", "e", "d", "von", "dei", "en", "et"}
FILLER = {"winery", "wineries", "wines", "wine", "estate", "cellars", "cellar", "vineyards", "vineyard"}
GENERIC = {"chateau", "domaine", "domaines", "bodega", "bodegas", "cantina", "tenuta", "reserve", "reserva", "special", "grand", "cru",
           "premier", "red", "white", "rose", "blanc", "rouge", "brut", "sparkling", "dry", "sweet", "semi", "classic", "private",
           "collection", "limited", "edition", "selected", "sancerre", "chablis", "bordeaux", "rioja", "chianti", "champagne",
           "prosecco", "cava", "moscato", "port", "blend", "cuvee", "vin", "les", "le", "la", "de", "du", "kosher", "organic", "old", "new"}
GENERIC |= {w for g in GRAPES for w in g.lower().split()}
fold = lambda s: " ".join(re.sub(r"[^0-9a-z]+", " ", "".join(c for c in unicodedata.normalize("NFKD", s)
                                                            if not unicodedata.combining(c)).lower()).split())


def nice(tokens):
    out = []
    for i, t in enumerate(tokens):
        if t in WORDS: out.append(WORDS[t])
        elif i and t in SMALL: out.append(t)
        else: out.append(t[:1].upper() + t[1:])
    return " ".join(out)


def main(paths):
    text = "".join(open(p, encoding="utf-8").read() for p in paths)
    brands = {tuple(w for w in b.split("-") if w not in FILLER) for b in re.findall(r"/brands?/([^/<]+)/?</loc>", text)}
    # The list's own producers, by their words without "Winery" and the like: their spelling wins.
    d = json.loads(LIST.read_text())
    known = {}
    for w in d["tables"]["winery"]:
        k = tuple(x for x in fold(re.sub(r"\(.*?\)", " ", w)).split() if x not in FILLER)
        if k and not set(k) <= GENERIC and (len(k) > 1 or len(k[0]) > 3): known.setdefault(k, w)
    brands = {b for b in brands if b and not set(b) <= GENERIC and b != ("winery",)}
    seen, rows = set(), []
    for slug in re.findall(r"<loc>https?://(?:www\.)?royalwine\.com/wines/([^</]+)/?</loc>", text):
        if re.search(r"(^|-)(combo|sampler|gift|duo|trio)(-|$)", slug): continue
        toks = [t for t in slug.split("-") if t and not DROP.match(t) and not re.fullmatch(r"(19|20)\d\d", t)]
        toks = " ".join(toks).replace("s r", "special reserve").split()  # Herzog's "S R"
        while len(toks) > 2 and len(toks[-1]) == 1: toks.pop()  # Royal's kashrut codes: "N", "N V", "N Y S"
        cut = None
        for n in range(min(4, len(toks) - 1), 0, -1):  # the longest start that names a producer, leaving a name
            head = tuple(t for t in toks[:n] if t not in FILLER)
            if head and (head in brands or head in known):
                cut = n; break
        if not cut: continue
        head = tuple(t for t in toks[:cut] if t not in FILLER)
        winery, name = known.get(head) or nice(list(head)), nice(toks[cut:])
        if SPIRITS.search(name) or len(name) < 2: continue
        k = (fold(winery), fold(name))
        if k in seen: continue
        seen.add(k)
        rows.append((winery, name, colour(name), ",".join(grapes_of(name))))
    print("winery\tname\ttype\tgrapes")
    for r in rows: print("\t".join(r))
    print(f"{len(rows)} wines from {len({r[0] for r in rows})} producers", file=sys.stderr)


if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    main(sys.argv[1:])
