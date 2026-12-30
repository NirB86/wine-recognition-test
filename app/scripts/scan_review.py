#!/usr/bin/env python3
"""Review real scans: which labels the app gets wrong, and why.

Input, any mix of:
  - scan logs saved on a phone (Settings → For testing → "Save the scan log as a file"), .csv
  - the shared scan logs from the Supabase dashboard: run supabase/missed_scans.sql in the SQL Editor and
    export the result as CSV (no user ids: a phone number per person, and the name of the wine added
    after a miss). A plain Table Editor export of scan_reports works too.

  python3 scripts/scan_review.py cepage-scans-*.csv scan_reports_rows.csv > scan-review.md

Prints a Markdown report: how often the first suggestion was right, where the right wine ranked,
the scans that missed (added as a private wine, or left) with the words the phone read, the words
that keep turning up in misses, and slow or "not a wine" scans. Wine names come from
public/data/wines.json when a chosen wine is in the list.
"""
import csv, json, re, sys, collections, statistics, pathlib

csv.field_size_limit(10**9)
COLS = {"top suggestion": "top", "top score": "topScore", "read ms": "readMs", "total ms": "totalMs",
        "read twice": "reread", "first score": "firstScore", "wine picture": "picture", "not wine": "notWine"}


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def load(paths):
    out, seen = [], set()
    for p in paths:
        with open(p, newline="", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                if "data" in r and r["data"].strip().startswith("{"):  # scan_reports export
                    d = json.loads(r["data"])
                    e = {**d, "top": (d.get("suggestions") or [{}])[0].get("name"), "topScore": (d.get("suggestions") or [{}])[0].get("score"),
                         "who": r.get("phone") or (r.get("user_id") or "")[:8], "added": (r.get("added") or "").strip()}
                else:  # a phone's own log
                    e = {COLS.get(k, k): v for k, v in r.items()}
                    e["who"] = pathlib.Path(p).stem
                    e["reread"] = e.get("reread") == "yes"
                    e["notWine"] = e.get("notWine") == "yes"
                k = (e.get("at"), e.get("read"), e.get("kind"))
                if k in seen:
                    continue
                seen.add(k)
                for n in ("rank", "readMs", "totalMs", "topScore", "firstScore", "picture"):
                    e[n] = num(e.get(n))
                out.append(e)
    return out


def names():
    p = pathlib.Path(__file__).resolve().parent.parent / "public/data/wines.json"
    if not p.exists():
        return {}
    d = json.loads(p.read_text())
    T, C = d["tables"], d["cols"]
    return {f"x:{i}": f'{T["winery"][C["winery"][j]]} {C["name"][j]}' for j, i in enumerate(C["id"])}


def pct(a, b):
    return f"{100 * a / b:.0f}%" if b else "–"


def list_lines(entries):
    """Wine lists read (restaurant lists): the lines no wine matched, most often seen first."""
    lists = [e for e in entries if e.get("kind") in ("list", "receipt")]
    if not lists:
        return
    seen = collections.Counter()
    for e in lists:
        for t in set(e.get("unmatched") or []):
            seen[re.sub(r"\s+", " ", t).strip()] += 1
    print(f"\n## Wine lists and receipts: lines no wine matched\n\n{len(lists)} lists read, {sum(e.get('found') or 0 for e in lists)} wines found on them. "
          "Each line below may be a wine the list lacks (or a price, a heading); check before adding.\n")
    print("| Seen | Line |\n|---|---|")
    for t, n in seen.most_common(200):
        print(f"| {n} | {t.replace('|', '/')} |")


def main(paths):
    entries = load(paths)
    list_lines(entries)
    scans = [e for e in entries if e.get("kind") not in ("list", "receipt") and e.get("outcome") in ("picked", "private", "left")]
    if not scans:
        print("No finished scans in these files.")
        return
    wn = names()
    n = len(scans)
    oc = collections.Counter(e["outcome"] for e in scans)
    first = sum(1 for e in scans if e["outcome"] == "picked" and e["rank"] == 1)
    ranks = collections.Counter(int(e["rank"]) for e in scans if e["outcome"] == "picked" and e["rank"])
    print(f"# Scan review: {n} scans from {len({e['who'] for e in scans})} phone(s)\n")
    print("| | scans | share |\n|---|---:|---:|")
    print(f"| First suggestion was right | {first} | {pct(first, n)} |")
    print(f"| Right wine lower in the list | {oc['picked'] - first} | {pct(oc['picked'] - first, n)} |")
    print(f"| Not found: added as a private wine | {oc['private']} | {pct(oc['private'], n)} |")
    print(f"| Not found: left the screen | {oc['left']} | {pct(oc['left'], n)} |")
    if ranks:
        print("\nWhere the right wine was: " + ", ".join(f"#{k}: {v}" for k, v in sorted(ranks.items())))
    by = collections.Counter((e.get("source"), e.get("reader")) for e in scans)
    print("\nBy camera and reader: " + ", ".join(f"{s or '?'}/{r or '?'}: {v}" for (s, r), v in by.most_common()))

    miss = [e for e in scans if e["outcome"] in ("private", "left")]
    added = collections.Counter(e["added"] for e in miss if e.get("added"))
    if added:
        print(f"\n## Wines people added after a missed scan ({len(added)}): candidates for the list\n")
        print("| wine | times |\n|---|---:|")
        for w, c in added.most_common():
            print(f"| {w.replace('|', '/')} | {c} |")
    if miss:
        print(f"\n## The {len(miss)} misses\n")
        print("| when | how | words read | best guess (score) | added as | why |\n|---|---|---|---|---|---|")
        for e in sorted(miss, key=lambda e: e.get("at") or ""):
            guess = f'{e.get("top") or "–"} ({e["topScore"]:.2f})' if e.get("topScore") is not None else (e.get("top") or "–")
            flags = ", ".join(x for x in [e.get("why") or "", "not a wine?" if e.get("notWine") else "", "read twice" if e.get("reread") else ""] if x)
            read = (e.get("read") or "").replace("|", "/")[:90] or "(nothing)"
            print(f'| {(e.get("at") or "")[:16]} | {e["outcome"]} | {read} | {guess} | {(e.get("added") or "–").replace("|", "/")} | {flags} |')
        words = collections.Counter(w for e in miss for w in set(re.findall(r"[^\W\d_]{4,}", (e.get("read") or "").lower())))
        common = [(w, c) for w, c in words.most_common(25) if c > 1]
        if common:
            print("\nWords that keep turning up in misses (a producer or region the list may lack): " + ", ".join(f"{w} ({c})" for w, c in common))
        empty = sum(1 for e in miss if not (e.get("read") or "").strip())
        if empty:
            print(f"\n{empty} {'miss' if empty == 1 else 'misses'} read no words at all: the photo, not the list, is the problem there (light, angle, blur).")

    low = [e for e in scans if e["outcome"] == "picked" and (e["rank"] or 0) > 1]
    if low:
        print(f"\n## Found, but not first ({len(low)})\n")
        print("| words read | first suggestion | the right wine (rank) |\n|---|---|---|")
        for e in low:
            right = wn.get(e.get("chosen") or "", e.get("chosen") or "?")
            print(f'| {(e.get("read") or "")[:80]} | {e.get("top") or "–"} | {right} (#{int(e["rank"])}) |')

    t = [e["totalMs"] for e in scans if e.get("totalMs")]
    if t:
        slow = sum(1 for x in t if x > 8000)
        print(f"\nTime to suggestions: median {statistics.median(t) / 1000:.1f} s, slowest {max(t) / 1000:.1f} s, {slow} over 8 s.")
    nw = [e for e in scans if e.get("notWine")]
    if nw:
        wrong = sum(1 for e in nw if e["outcome"] == "picked")
        print(f'\n"Not a wine" said {len(nw)} time{"s" if len(nw) != 1 else ""}; {wrong} of those were wines after all (picked from the list).')


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
