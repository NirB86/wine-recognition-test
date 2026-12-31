"""Give Israeli supermarket wines their producer (scripts/clean_list.py's sequel, reports/20261231-list-clean).

The supermarket price lists (origin 5) write the producer only inside the Hebrew name, or not at all:
"Merlot (היוצר בראשית מרלו)", "Classic Merlot (קלאסיק מרלו)". The app then shows a wine with no producer.
Two sure signs of the producer, nothing guessed:

1. Its Hebrew name is in the text: the Israeli wineries of lib/hebrewNames.ts (also cut short at the end of
   the line, "טפרבר" for "טפרברג"), and a few imported brands sold in Israel (BRANDS below).
2. Its series belongs to one winery only, among the Israeli wines that have a producer: "Classic" is
   Barkan's, "Private Collection" Carmel's, "Vision" Teperberg's. A series two wineries share ("Estate":
   Dalton and Tishbi) is left alone.

Vermouth sold as wine ("מרטיני רוסו", Martini Rosso) is taken out, as clean_list.py takes out other non-wines.

Then a wine that is now the copy of exactly one wine of its producer (same words, same colour) merges into it,
its barcode and saved ids moving with it, as in clean_list.py.

  python3 scripts/israeli_producers.py            # report
  python3 scripts/israeli_producers.py --write    # save public/data/wines.json
"""
import collections, json, re, sys, unicodedata

PATH = "public/data/wines.json"

# Imported wines sold in Israel under their own brand: the Hebrew spelling, then the producer as the list writes it.
BRANDS = [("גאטו נגרו", "Gato Negro"), ("בלו נאן", "Blue Nun"), ("ברטנורה", "Bartenura"), ("מרטיני", "Martini"),
          ("קדם", "Kedem"), ("יקבי אפרת", "Efrat"), ("דון חוליו", "Don Julio"), ("מונטסאנו", "Montesano"),
          ("קזה די לואיג'י", "Casa di Luigi"),
          # Read from the supermarket wines still without a producer (31 Dec 2026), as the list spells them.
          ("יקב טורא", "Tura (טורא)"), ("טורא", "Tura (טורא)"), ("מוני", "Mony"), ("יקב מוני", "Mony"),
          ("אדיר", "Adir (אדיר)"), ("טרפיצה", "Trapiche"), ("סרטורי", "Sartori di Verona"), ("קודורניו", "Codorníu"),
          ("גוזף דרוהין", "Joseph Drouhin"), ("ג'וזף דרוהין", "Joseph Drouhin"), ("דרוהין", "Joseph Drouhin"),
          ("ציטרה", "Citra"), ("סאלנטיין", "Salentein"), ("פורטילו", "Salentein"), ("מרקז דה קסרס", "Marqués de Cáceres"),
          ("שוכמן", "Schuchmann Wines"), ("אסקנלי", "Askaneli Brothers"), ("רוקה דלה מאציה", "Rocca delle Macìe"),
          ("אבראו דורסו", "Abrau Durso (Абрау-Дюрсо)"), ("נידרברג", "Nederburg"), ("ארגנטו", "Argento"),
          ("קלאודי ביי", "Cloudy Bay"), ("רנאטו ראטי", "Renato Ratti"), ("יילנדס", "Yealands"), ("ברון דה לסטק", "Baron de Lestac"),
          ("בוטגה", "Bottega"), ("צינזנו", "Cinzano"), ("דון סימון", "Don Simon")]

# Vermouth, in the wine aisle's price list: Martini Rosso, Bianco, Extra Dry (Martini Asti is a wine and stays).
VERMOUTH = re.compile(r"ורמוט|מרטיני (רוסו|ביאנקו|אקסטרה|רוזה|פיירו|ביטר)")

# Words that tell no series apart: grapes come from the list itself; these are the rest.
PLAIN = {"red", "white", "rose", "dry", "semi", "sweet", "the", "wine", "and", "de", "dessert", "blend", "reserve",
         "special", "late", "harvest", "brut", "kosher"}


def words(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.findall(r"[a-z0-9]+", s)


def hebrew_wineries():
    src = open("src/lib/hebrewNames.ts").read()
    start = src.index("export const WINERIES")
    rows = [re.findall(r'"([^"]+)"', line) for line in src[start:src.index("];", start)].splitlines()
            if line.strip().startswith("[")]
    return [(he, row[0]) for row in rows for he in row[1:]] + BRANDS


def main(write):
    d = json.load(open(PATH)); C = d["cols"]; T = d["tables"]
    n = len(C["id"])
    winery = lambda i: T["winery"][C["winery"][i]]
    typ = lambda i: T["type"][C["type"][i]]
    country = lambda i: T["country"][C["country"][i]]
    grape_words = {w for g in T["grape"] for w in words(g)}

    # The producer as the list already spells it most often ("Carmel (יקבי כרמל)" for Carmel).
    spelled = collections.Counter(winery(i) for i in range(n) if winery(i).strip())
    def spelling(latin):
        options = [w for w in spelled if w == latin or w.startswith(latin + " (") or w.startswith(latin + " Winery")]
        return max(options, key=lambda w: spelled[w]) if options else latin
    # Its country, where all its other wines agree (Gato Negro is Chilean, though sold in Israel).
    countries = collections.defaultdict(collections.Counter)
    for i in range(n):
        if winery(i).strip() and country(i): countries[winery(i)][country(i)] += 1

    # 1. The Hebrew name in the text.
    heb = sorted(hebrew_wineries(), key=lambda p: -len(p[0]))
    def by_hebrew(name):
        toks = re.findall(r"[\u05d0-\u05ea][\u05d0-\u05ea'׳\"]*", name)
        found = set()
        for he, latin in heb:
            ht = he.split()
            for k in range(len(toks) - len(ht) + 1):
                seg = toks[k:k + len(ht)]
                cut = (k + len(ht) == len(toks) and seg[:-1] == ht[:-1] and len(seg[-1]) >= 4
                       and ht[-1].startswith(seg[-1]))
                if seg == ht or cut: found.add(latin)
        return found

    # 2. A series one winery owns.
    latin_key = lambda i: frozenset(w for w in words(re.sub(r"\(.*?\)", "", C["name"][i])) if not w.isdigit() and w not in PLAIN)
    israeli = collections.defaultdict(set)
    for i in range(n):
        if country(i) == "Israel" and winery(i).strip(): israeli[latin_key(i)].add(winery(i))
    # Only for a wine made in Israel (an Israeli barcode, 729), and only when the Latin reading explains the
    # Hebrew: "Classico (קודורניו קלאסיקו קאווה)" is Codorníu's, not Flam's; "Private Bin" of Villa Maria
    # is not Carmel's Private Collection.
    israeli_code = {wid for code, wid in d["barcodes"].items() if code.startswith("729")}
    HE_FILL = {"אדום", "לבן", "רוזה", "ורוד", "יבש", "חצי", "מתוק", "מבעבע", "כשר", "לפסח", "יין", "יקב", "יקבי", "מל", "ליטר"}
    def unread_hebrew(i):
        he = [w for w in re.findall(r"[\u05d0-\u05ea][\u05d0-\u05ea'\"]*", C["name"][i]) if w not in HE_FILL]
        return len(he) > len([w for w in words(C["name"][i]) if not w.isdigit()])
    def by_series(i):
        k = latin_key(i)
        if not k - grape_words: return set()  # a grape alone names no series
        if C["id"][i] not in israeli_code or unread_hebrew(i): return set()
        owners = set()
        for kk, ws in israeli.items():
            if k <= kk: owners |= ws
        return owners

    gone = {i for i in range(n) if C["origin"][i] == 5 and VERMOUTH.search(C["name"][i])}
    print(f"vermouth out: {len(gone)}: " + ", ".join(C["name"][i] for i in gone))
    found = {}
    how = collections.Counter()
    for i in range(n):
        if winery(i).strip() or C["origin"][i] != 5 or i in gone: continue
        h = by_hebrew(C["name"][i])
        if len(h) == 1: found[i] = spelling(next(iter(h))); how["Hebrew name"] += 1; continue
        if h: continue  # two producers named: leave it
        s = by_series(i)
        if len(s) == 1: found[i] = next(iter(s)); how["series"] += 1
    empty = sum(1 for i in range(n) if not winery(i).strip() and C["origin"][i] == 5)
    print(f"no producer: {empty}; found: {len(found)} ({dict(how)})")
    for i, w in list(found.items())[:200]: print(f"     {w:28} <= {C['name'][i]}")

    # 3. Copies of a wine of the same producer.
    # Brackets hold the chain's Hebrew only in supermarket names; elsewhere they are part of the name
    # ("Империал (Imperial) Brut Rosé"). A number that isn't a year names a line ("1791 Pinotage") and counts.
    key = lambda i, w: frozenset(x for x in words(re.sub(r'\(.*?\)', '', C['name'][i]) if C["origin"][i] == 5 else C['name'][i])
                                 if not re.fullmatch(r"(19|20)\d\d", x) and x not in {"red", "white", "rose", "dry", "the", "wine"})
    # The colour and the grapes the Hebrew says count too: "Impression (סנגובזה אימפרשן)" is a Sangiovese, not the
    # Impression Rosé, though its Latin name says only "Impression".
    HE_COLOUR = {"אדום": "Red", "לבן": "White", "רוזה": "Rosé", "מבעבע": "Sparkling"}
    def colour(i):
        said = {c for he, c in HE_COLOUR.items() if he in C["name"][i].split() or f"({he}" in C["name"][i]}
        if typ(i) in ("Red", "White", "Rosé", "Sparkling", "Dessert"): said.add(typ(i))
        return next(iter(said)) if len(said) == 1 else ("?" if said else "")
    src = open("src/lib/hebrewNames.ts").read()
    block = src[src.index("const GRAPES"):src.index("];", src.index("const GRAPES"))]
    he_grapes = sorted(((he, row[0]) for row in (re.findall(r'"([^"]+)"', l) for l in block.splitlines() if l.strip().startswith("["))
                        for he in row[1:]), key=lambda p: -len(p[0]))
    def grapes_said(i):
        text, said = " ".join(re.findall(r"[\u05d0-\u05ea][\u05d0-\u05ea'׳\" ]*", C["name"][i])), set()
        for he, latin in he_grapes:
            if he in text: said.add(latin); text = text.replace(he, " ")
        # a word cut short by the price list ("ריזל", "גוורצטרמ"): the start of a grape's name, 4 letters or more
        for w in text.split():
            if len(w) >= 4: said |= {latin for he, latin in he_grapes if he.replace(" ", "").startswith(w)}
        return said
    by = collections.defaultdict(list)
    for i in range(n):
        if winery(i).strip() and C["origin"][i] != 5: by[(winery(i), key(i, winery(i)))].append(i)
    twin = {}
    for i, w in found.items():
        k = key(i, w)
        if not k: continue
        target = lambda j: set(words(C["name"][j]))
        ok = [j for j in by.get((w, k), []) if colour(i) not in ("", "?") and colour(i) == colour(j)
              and all(set(words(g)) <= target(j) | {w for x in C["grapes"][j] for w in words(T["grape"][x])}
                      for g in grapes_said(i))]
        if len(ok) == 1: twin[i] = ok[0]
    print(f"copies merged into the producer's wine: {len(twin)}")
    for i, j in list(twin.items())[:80]: print(f"     {C['name'][i]}  ->  {winery(j)} | {C['name'][j]}")

    moved_country = 0
    if not write: return
    if not (found or twin or gone): print("nothing to change: file left as it is"); return  # a rewrite would make every phone download the list again
    for i, w in found.items():
        if w not in T["winery"]: T["winery"].append(w)
        C["winery"][i] = T["winery"].index(w)
        cs = countries.get(w)
        if cs and len(cs) == 1 and country(i) in ("Israel", "") and next(iter(cs)) != country(i):
            C["country"][i] = T["country"].index(next(iter(cs))); moved_country += 1
    ids = {C["id"][i]: C["id"][j] for i, j in twin.items()}
    dropped = {C["id"][i] for i in gone}
    d["barcodes"] = {code: ids.get(wid, wid) for code, wid in d["barcodes"].items() if wid not in dropped}
    d["moved"] = {**d.get("moved", {}), **{str(k): v for k, v in ids.items()}}
    keep = [i for i in range(n) if i not in twin and i not in gone]
    for col, vals in C.items(): C[col] = [vals[i] for i in keep]
    d["count"] = len(keep)
    json.dump(d, open(PATH, "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"saved: {len(keep)} wines ({len(found)} given a producer, {moved_country} moved to the producer's country, "
          f"{len(twin)} copies merged, {len(gone)} vermouths out)")


if __name__ == "__main__":
    main("--write" in sys.argv)
