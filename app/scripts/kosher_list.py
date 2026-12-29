#!/usr/bin/env python3
"""Read the wines in the OU's Passover guide (its "Wines & Liquors" pages) into rows: producer and wine name.

The OU (Orthodox Union) publishes a yearly guide of products certified kosher for Passover, free at
kashrut.com / oupassover.org. Its wine pages list each producer in capitals, then its wines. Only those
facts are taken (producer, wine name, and a colour or grape when the name says it); no other text.

  pdftotext -f 92 -l 104 OU_2026_PassoverGuide.pdf ou-wines.txt   # the "Wines & Liquors" pages (2026 guide)
  python3 scripts/kosher_list.py ou-wines.txt > scripts/kosher_wines.tsv

Then `python3 scripts/add_kosher.py` adds them to the wine list.
"""
import re, sys

SPIRITS = re.compile(r"\b(vodka|whisk(e)?y|bourbon|tequila|mezcal|rum|gin|brandy|cognac|armagnac|arak|ouzo|liqueur|liquor|schnapps|"
                     r"slivovitz|grappa|chacha|beer|ale|lager|sake|soju|juice|vinegar|water|seltzer|soda|cocktail|martini|spritz|"
                     r"limoncello|amaretto|sambuca|absinthe|pisco|calvados|eau de vie|spirit|cooler|hard cider|cider|mead|"
                     r"sweetener|zero calorie|cooking|alcohol|anis|anisette|brandwien|flavou?red|must|boukha|sacramental|concord|grape drink|non.?alcoholic|dealcoholized|vermouth|sangria)\b", re.I)
SKIP_BRAND = re.compile(r"^(PRODUCTS BEARING AN|OR AN|WINES? ?&|LIQUORS|WATER|CERTIFIED PRODUCTS|OU GUIDE|WWW\.)", re.I)
CAPS = re.compile(r"^[A-Z0-9À-ÖØ-Þ][A-Z0-9À-ÖØ-Þ’'&.,/()\- ]*$")
GRAPES = ["Cabernet Sauvignon", "Cabernet Franc", "Petit Verdot", "Petite Sirah", "Sauvignon Blanc", "Pinot Noir", "Pinot Grigio",
          "Pinot Gris", "Chenin Blanc", "Gewurztraminer", "Grenache", "Tempranillo", "Sangiovese", "Nebbiolo", "Zinfandel", "Primitivo",
          "Carmenere", "Malbec", "Merlot", "Shiraz", "Syrah", "Chardonnay", "Riesling", "Moscato", "Muscat", "Viognier", "Marselan",
          "Carignan", "Mourvedre", "Barbera", "Montepulciano", "Albarino", "Verdejo", "Torrontes", "Semillon", "Roussanne", "Marsanne",
          "Colombard", "Emerald Riesling", "Argaman", "Petit Sirah", "Mencia", "Garnacha", "Monastrell", "Bobal", "Macabeo"]
RED_W = re.compile(r"\b(red|rouge|rosso|tinto|port|cabernet|merlot|shiraz|syrah|malbec|pinot noir|zinfandel|tempranillo|sangiovese|nebbiolo|"
                   r"carmenere|petit verdot|petite? sirah|grenache|garnacha|carignan|barbera|montepulciano|primitivo|bordeaux|rioja|chianti|"
                   r"barolo|amarone|argaman|marselan|mourvedre|monastrell|bobal|meritage|gsm|cotes du rhone|saint.emilion|medoc|pomerol)\b", re.I)
WHITE_W = re.compile(r"\b(white|blanc|bianco|blanco|chardonnay|sauvignon blanc|riesling|pinot gri[gs]io?|moscato|muscat|viognier|chenin|"
                     r"gewurztraminer|semillon|roussanne|marsanne|colombard|albarino|verdejo|torrontes|chablis|sancerre|macabeo|soave)\b", re.I)
ROSE_W = re.compile(r"\b(ros[ée]|rosado|rosato|blush)\b", re.I)
SPARK_W = re.compile(r"\b(sparkling|brut|champagne|cava|prosecco|cremant|spumante|asti|lambrusco|methode)\b", re.I)


def fold(s):
    return s.replace("’", "'").replace("Sauginon", "Sauvignon")


def colour(text):
    if re.match(r"\s*(red|rouge|rosso|tinto)\b", text.split("\t")[-1], re.I): return "Red"
    if SPARK_W.search(text): return "Sparkling"
    if ROSE_W.search(text): return "Rosé"
    if re.search(r"\b(port|sherry|late harvest|ice wine|dessert|sauternes|tokaji)\b", text, re.I): return "Dessert"
    if WHITE_W.search(text): return "White"
    if RED_W.search(text): return "Red"
    return ""


def grapes_of(text):
    t = text.lower().replace("é", "e")
    found = [g for g in GRAPES if g.lower() in t]
    return [g for g in found if not any(g != h and g.lower() in h.lower() for h in found)][:3]


def items(body):
    """Join the wrapped lines and split them into wine names."""
    text = ""
    for line in body:
        line = line.strip()
        if not text: text = line
        elif text.endswith("-") and line[:1].islower(): text = text[:-1] + line
        else: text += " " + line
    out, depth, cur = [], 0, ""
    for ch in text:  # split on commas outside brackets
        if ch in "([": depth += 1
        if ch in ")]": depth = max(0, depth - 1)
        if ch == "," and depth == 0: out.append(cur); cur = ""
        else: cur += ch
    out.append(cur)
    names = []
    for n in out:
        n = re.sub(r"\s+", " ", n).strip(" .;:")
        if n.count("(") != n.count(")"): n = n.replace("(", "").replace(")", "").strip()
        n = re.sub(r"^[A-Z ]{3,}: ?", "", n)  # "SPARKLING: Blush" sub-headings
        if 2 <= len(n) <= 80 and re.search(r"[A-Za-z]{2}", n) and not SPIRITS.search(n) and not re.fullmatch(r"\d+(cl|ml|l)?", n, re.I):
            names.append(n)
    return names


def parse(lines):
    rows, brand, body, prev_caps = [], None, [], None

    def flush():
        if brand and body:
            for n in items(body):
                rows.append((brand, n))

    for raw in lines:
        line = fold(raw.strip())
        if not line or re.fullmatch(r"\d+", line) or SKIP_BRAND.match(line) or "oupassover" in line.lower():
            continue
        if CAPS.match(line) and re.search(r"[A-Z]{2}", line) and len(line) <= 60:
            if brand and not body and prev_caps and len(prev_caps.split()) >= 3 and len(line.split()) <= 2:
                brand = f"{brand} {line}"  # "ADIR WINERY-KEREM BEN" / "ZIMRA"
            else:
                flush(); brand, body = line, []
            prev_caps = line
            continue
        prev_caps = None
        if brand is not None:
            body.append(line)
    flush()
    return rows


def title(brand):
    small = {"de", "du", "des", "la", "le", "les", "di", "del", "della", "by", "and", "of", "the", "y", "e", "von", "dei"}
    words = brand.lower().split()
    return " ".join(w if (i and w in small) else re.sub(r"(^|[-/(’'])([a-zà-þ])", lambda m: m.group(1) + m.group(2).upper(), w)
                    for i, w in enumerate(words))


def main(path):
    lines = open(path, encoding="utf-8", errors="ignore").read().splitlines()
    start = next((i for i, l in enumerate(lines) if re.match(r"^WINES? ?&", l.strip())), None)
    if start is None:
        sys.exit("No \"WINES &\" heading in that text: give it the guide's wine pages.")
    rows = parse(lines[start:])
    seen, out = set(), []
    for brand, name in rows:
        if SPIRITS.search(brand) and not re.search(r"\b(wine|winery|vineyard|cellar|chateau|domaine|bodega)", brand, re.I):
            continue
        k = (brand.lower(), name.lower())
        if k in seen: continue
        seen.add(k)
        out.append((title(brand), name, colour(f"{brand} {name}"), ",".join(grapes_of(name))))
    print("winery\tname\ttype\tgrapes")
    for r in out:
        print("\t".join(r))
    print(f"{len(out)} wines from {len({r[0] for r in out})} producers", file=sys.stderr)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
