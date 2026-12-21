#!/usr/bin/env python3
"""Wine recognition test: label photos and typed partial names against X-Wines.

  python recognition_test.py photos PHOTO_DIR [--truth truth.csv]
  python recognition_test.py typed [--queries queries.csv]
  python recognition_test.py all PHOTO_DIR

Every run writes a folder under reports/ with report.md, photos.csv and typed.csv.
See README.md for the verdict rules and the truth/queries file formats.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import random
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from xwines_match import XWines, norm, tokens

HERE = Path(__file__).resolve().parent
# The full 100K list if it has been downloaded (get_data.py), else the 100-wine Test list.
DEFAULT_DATASET = next(p for p in (HERE / "data" / "XWines_Full_100K_wines.csv",
                                   HERE / "data" / "XWines_Test_100_wines.csv") if p.exists() or "Test" in p.name)
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif"}

CORRECT, WRONG, NOT_FOUND, UNSCORED = "correct", "wrong", "not found", "unscored"
AMBIGUOUS = "ambiguous"  # several wines tie for first place and the right one is among them


# ---------------------------------------------------------------- photos ----

def load_truth(path: Path | None, files: list[Path], db: XWines) -> dict[str, int | None | str]:
    """Map file name -> expected WineID, None (wine is not in the dataset) or "?" (unknown).

    Without a truth file, a file named after a WineID (e.g. 100062.jpeg) is taken as that wine:
    this is how the X-Wines sample label photos are named.
    """
    truth: dict[str, int | None | str] = {}
    if path:
        with open(path, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                v = (row.get("wine_id") or "").strip()
                truth[row["file"].strip()] = int(v) if v.isdigit() else None
    for p in files:
        if p.name not in truth:
            truth[p.name] = int(p.stem) if p.stem.isdigit() and int(p.stem) in db.by_id else "?"
    return truth


def match_reading(db: XWines, reading: dict, exclude: set[int] | None = None):
    """Search with producer + wine name; if that is weak, also try the label's visible text."""
    kw = dict(country=reading.get("country") or None, exclude_ids=exclude, grapes=reading.get("grapes") or [])
    wt = reading.get("wine_type")
    kw["wine_type"] = None if wt in (None, "unknown") else wt
    q1 = f"{reading.get('producer', '')} {reading.get('wine_name', '')}"
    best = db.search(q1, coverage_weight=0.7, **kw)
    used = "producer + name"
    if not best or best[0].score < 90:
        q2 = " ".join(reading.get("visible_text") or [])[:300]
        alt = db.search(q2, coverage_weight=0.35, pool=80, **kw) if q2.strip() else []
        if alt and (not best or alt[0].score > best[0].score):
            best, used = alt, "label text"
    return best, used


def verdict(expected, top, threshold: float, expected_recall: float | None = None) -> str:
    found = bool(top) and top[0].score >= threshold
    if expected == "?":
        return UNSCORED
    if expected is None:
        return NOT_FOUND + " (expected)" if not found else WRONG
    if not found:
        return NOT_FOUND
    if top[0].wine.wine_id == expected:
        return CORRECT
    # The query fits the right wine as fully as the winner; only name length broke the tie.
    # The query fits the right wine as fully as the winner: it cannot tell them apart.
    if expected_recall is None:
        expected_recall = next((m.recall for m in top if m.wine.wine_id == expected), 0.0)
    return AMBIGUOUS if expected_recall >= top[0].recall - 0.5 else WRONG


def run_photos(args, db: XWines) -> tuple[list[dict], dict]:
    from label_reader import LabelReader

    folder = Path(args.photo_dir)
    files = sorted(p for p in folder.iterdir() if p.suffix.lower() in IMAGE_EXT)
    if args.limit:
        files = files[: args.limit]
    if not files:
        raise SystemExit(f"No images in {folder}")
    if any(p.suffix.lower() in {".heic", ".heif"} for p in files):
        try:
            from pillow_heif import register_heif_opener
            register_heif_opener()
        except ImportError:
            raise SystemExit("HEIC photos found: pip install pillow-heif, or export them as JPEG.")
    truth = load_truth(Path(args.truth) if args.truth else None, files, db)
    reader = LabelReader(model=args.model, cache_dir=HERE / "cache", effort=args.effort)

    print(f"Reading {len(files)} labels with {args.model} ({args.workers} at a time)...", file=sys.stderr)
    done = 0

    def work(p: Path):
        nonlocal done
        r = reader.read(p)
        done += 1
        print(f"  [{done}/{len(files)}] {p.name}{' (cached)' if r.get('cached') else ''}"
              f"{'  ERROR ' + r['error'] if r.get('error') else ''}", file=sys.stderr)
        return p, r

    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        results = list(ex.map(work, files))

    rows, tokens_in, tokens_out = [], 0, 0
    for p, r in results:
        exp = truth[p.name]
        u = r.get("usage") or {}
        if not r.get("cached"):
            tokens_in += u.get("input_tokens", 0)
            tokens_out += u.get("output_tokens", 0)
        reading = r.get("reading")
        row = {"file": p.name, "expected_id": "" if exp in (None, "?") else exp,
               "expected": "(not in dataset)" if exp is None else ("?" if exp == "?" else db.by_id[exp].label)}
        if not reading:
            row.update(verdict=NOT_FOUND if exp not in ("?",) else UNSCORED, error=r.get("error", ""),
                       read_producer="", read_name="", read_vintage="", confidence="", match="", match_id="",
                       score="", method="", expected_rank="", vintage_in_xwines="", loo="")
            rows.append(row)
            continue
        top, used = match_reading(db, reading)
        v = verdict(exp, top, args.threshold)
        rank = ""
        if isinstance(exp, int):
            ids = [m.wine.wine_id for m in top]
            rank = ids.index(exp) + 1 if exp in ids else "-"
        best = top[0] if top else None
        vint = reading.get("vintage")
        vint_ok = ""
        if best and vint:
            vint_ok = "yes" if vint in best.wine.vintages else "no"
        # Leave-one-out: hide the true wine and check the search says "not found" instead of
        # confidently returning a different wine. This is what happens with a wine that is
        # missing from the dataset.
        loo = ""
        if isinstance(exp, int) and args.leave_one_out:
            alt, _ = match_reading(db, reading, exclude={exp})
            loo = "ok (not found)" if not alt or alt[0].score < args.threshold else \
                f"FALSE MATCH: {alt[0].wine.label} ({alt[0].score})"
        row.update(
            verdict=v, error="",
            read_producer=reading.get("producer", ""), read_name=reading.get("wine_name", ""),
            read_vintage=vint or "", confidence=reading.get("confidence", ""),
            match=best.wine.label if best else "", match_id=best.wine.wine_id if best else "",
            score=best.score if best else "", method=used, expected_rank=rank,
            vintage_in_xwines=vint_ok, loo=loo,
        )
        rows.append(row)
    meta = {"files": len(files), "input_tokens": tokens_in, "output_tokens": tokens_out,
            "cached": sum(1 for _, r in results if r.get("cached"))}
    return rows, meta


# ----------------------------------------------------------------- typed ----

def drop_letter(word: str) -> str:
    i = len(word) // 2
    return word[:i] + word[i + 1:]


def generate_queries(db: XWines, wine_ids: list[int]) -> list[dict]:
    """Partial-name queries the way a person types them in a shop: short, lowercase, unfinished."""
    out = []
    for wid in wine_ids:
        w = db.by_id[wid]
        name_t = tokens(w.name)
        winery_t = tokens(w.winery)
        all_t = [t for t in w.full_tokens if len(t) >= 4 and not t.isdigit()] or w.full_tokens
        rare = max(all_t, key=db.word_rarity)
        rare_name = max([t for t in name_t if len(t) >= 3] or name_t or all_t, key=db.word_rarity)
        qs = [
            ("full name, no accents", norm(f"{w.winery} {w.name}")),
            ("wine name only", w.name),
            ("winery + unfinished word", f"{' '.join(winery_t[:2])} {rare_name[:4]}".strip()),
            ("rarest word only", rare),
            ("typo in rarest word", f"{drop_letter(rare)} {next((t for t in all_t if t != rare), '')}".strip()),
        ]
        seen = set()
        for kind, q in qs:
            if q and q not in seen:
                seen.add(q)
                out.append({"query": q, "expected_id": wid, "kind": kind, "source": "generated"})
    return out


def loo_check(db: XWines, query: str, expected: int, threshold: float) -> str:
    """Hide the right wine; a good search now says "not found" instead of offering another wine."""
    alt = db.search(query, limit=1, coverage_weight=0.85, exclude_ids={expected})
    if not alt or alt[0].score < threshold:
        return "ok (not found)"
    return f"FALSE MATCH: {alt[0].wine.label} ({alt[0].score})"


def run_typed(args, db: XWines) -> list[dict]:
    queries: list[dict] = []
    if args.queries:
        with open(args.queries, newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                v = (row.get("expected_wine_id") or "").strip()
                queries.append({"query": row["query"], "expected_id": int(v) if v.isdigit() else None,
                                "kind": row.get("kind", "") or "custom", "source": "file"})
    if args.generate:
        ids = [w.wine_id for w in db.wines]
        random.Random(args.seed).shuffle(ids)
        queries += generate_queries(db, sorted(ids[: args.generate]))

    rows = []
    for q in queries:
        top = db.search(q["query"], limit=5, coverage_weight=0.85)
        exp = q["expected_id"]
        v = verdict(exp, top, args.threshold, db.recall_of(q["query"], exp) if exp else None)
        ids = [m.wine.wine_id for m in top]
        rows.append({
            "query": q["query"], "kind": q["kind"], "source": q["source"],
            "expected_id": exp or "", "expected": db.by_id[exp].label if exp else "(not in dataset)",
            "verdict": v, "top1": top[0].wine.label if top else "", "top1_id": ids[0] if ids else "",
            "score": top[0].score if top else "",
            "expected_rank": (ids.index(exp) + 1 if exp in ids else "-") if exp else "",
            "top5": " ; ".join(f"{m.wine.label} ({m.score})" for m in top),
            "loo": loo_check(db, q["query"], exp, args.threshold) if exp and args.leave_one_out else "",
        })
    return rows


# ---------------------------------------------------------------- report ----

def counts(rows, key="verdict"):
    c: dict[str, int] = {}
    for r in rows:
        c[r[key]] = c.get(r[key], 0) + 1
    return c


def pct(n, d):
    return f"{n}/{d} ({100 * n / d:.0f}%)" if d else "0/0"


def md_escape(s) -> str:
    return str(s).replace("|", "\\|").replace("\n", " ")


def write_csv(path: Path, rows: list[dict]):
    if not rows:
        return
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def write_report(out: Path, args, db: XWines, photo_rows, photo_meta, typed_rows) -> str:
    L = [f"# Wine recognition test, {dt.datetime.now():%Y-%m-%d %H:%M}", ""]
    L += [f"- Dataset: `{Path(args.dataset).name}` ({len(db)} wines)",
          f"- Match threshold: score {args.threshold} (below it, the answer is \"not found\")"]
    if photo_rows:
        L.append(f"- Vision model: `{args.model}` (effort {args.effort})")
    if len(db) < 5000:
        L += ["", f"> Only {len(db)} wines to choose from. Matching against the full 100K-wine dataset is "
                  "much harder; treat these numbers as an upper bound."]
    L.append("")

    if photo_rows:
        c = counts(photo_rows)
        scored = [r for r in photo_rows if r["verdict"] != UNSCORED]
        n = len(scored)
        L += ["## Label photos", ""]
        L += ["| Result | Photos |", "| --- | --- |"]
        for k in (CORRECT, AMBIGUOUS, WRONG, NOT_FOUND, NOT_FOUND + " (expected)", UNSCORED):
            if c.get(k):
                L.append(f"| {k} | {pct(c[k], n) if k != UNSCORED else c[k]} |")
        in5 = sum(1 for r in scored if isinstance(r.get("expected_rank"), int))
        with_id = sum(1 for r in scored if r["expected_id"] != "")
        if with_id:
            L += ["", f"Right wine anywhere in the top 5: {pct(in5, with_id)}."]
        loo = [r for r in photo_rows if r.get("loo")]
        if loo:
            ok = sum(1 for r in loo if r["loo"].startswith("ok"))
            L += [f"Leave-one-out (true wine hidden, should say not found): {pct(ok, len(loo))}; "
                  f"the rest returned a different wine with confidence."]
        vint = [r for r in photo_rows if r.get("read_vintage")]
        L += [f"Vintage read on {pct(len(vint), len(photo_rows))} photos."]
        if photo_meta["input_tokens"]:
            L += [f"API usage this run: {photo_meta['input_tokens']:,} input + "
                  f"{photo_meta['output_tokens']:,} output tokens ({photo_meta['cached']} readings from cache)."]
        L += ["", "### Per photo", "",
              "| Photo | Result | Label read (producer / name / vintage) | Best match (score) | Expected | Rank | Leave-one-out |",
              "| --- | --- | --- | --- | --- | --- | --- |"]
        order = {WRONG: 0, NOT_FOUND: 1, AMBIGUOUS: 2, UNSCORED: 4}
        for r in sorted(photo_rows, key=lambda r: (order.get(r["verdict"], 3), r["file"])):
            read = r["error"] or f"{r['read_producer']} / {r['read_name']} / {r['read_vintage'] or '-'}"
            best = f"{r['match']} ({r['score']})" if r["match"] else "-"
            L.append("| " + " | ".join(md_escape(x) for x in (
                r["file"], r["verdict"], read, best, r["expected"], r["expected_rank"], r["loo"])) + " |")
        L.append("")

    if typed_rows:
        c = counts(typed_rows)
        n = len(typed_rows)
        L += ["## Typed partial names", ""]
        L += ["| Result | Queries |", "| --- | --- |"]
        for k in (CORRECT, AMBIGUOUS, WRONG, NOT_FOUND, NOT_FOUND + " (expected)"):
            if c.get(k):
                L.append(f"| {k} | {pct(c[k], n)} |")
        with_id = [r for r in typed_rows if r["expected_id"] != ""]
        in5 = sum(1 for r in with_id if isinstance(r["expected_rank"], int))
        L += ["", f"Right wine in the top 5 suggestions: {pct(in5, len(with_id))}."]
        loo = [r for r in typed_rows if r.get("loo")]
        if loo:
            ok = sum(1 for r in loo if r["loo"].startswith("ok"))
            L += [f"Leave-one-out (right wine hidden, should say not found): {pct(ok, len(loo))}."]
        L += ["",
              "Leave-one-out matters most for full names: a partial query *should* keep suggesting other",
              "wines when the right one is missing, but a full name should come back \"not found\".", "",
              "| Query kind | Correct | In top 5 | Leave-one-out ok |", "| --- | --- | --- | --- |"]
        kinds: dict[str, list] = {}
        for r in typed_rows:
            kinds.setdefault(r["kind"], []).append(r)
        for k, rs in kinds.items():
            ok = sum(1 for r in rs if r["verdict"].startswith(CORRECT) or r["verdict"] == NOT_FOUND + " (expected)")
            t5 = sum(1 for r in rs if isinstance(r["expected_rank"], int))
            lo = [r for r in rs if r.get("loo")]
            lo_ok = sum(1 for r in lo if r["loo"].startswith("ok"))
            L.append(f"| {k} | {pct(ok, len(rs))} | {pct(t5, len(rs))} | {pct(lo_ok, len(lo)) if lo else '-'} |")
        misses = [r for r in typed_rows if r["verdict"] in (WRONG, NOT_FOUND, AMBIGUOUS)]
        if misses:
            L += ["", "### Misses", "", "| Query | Kind | Result | Expected | Got (score) | Rank |",
                  "| --- | --- | --- | --- | --- | --- |"]
            for r in misses:
                L.append("| " + " | ".join(md_escape(x) for x in (
                    r["query"], r["kind"], r["verdict"], r["expected"],
                    f"{r['top1']} ({r['score']})" if r["top1"] else "-", r["expected_rank"])) + " |")
        L += ["", "Every query, with its top 5, is in `typed.csv`.", ""]

    text = "\n".join(L)
    (out / "report.md").write_text(text, encoding="utf-8")
    return text


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("mode", choices=["photos", "typed", "all"])
    ap.add_argument("photo_dir", nargs="?", help="folder of label photos (photos / all)")
    ap.add_argument("--dataset", default=str(DEFAULT_DATASET),
                    help="X-Wines wine CSV, any version (default: Full 100K if downloaded, else Test 100)")
    ap.add_argument("--truth", help="CSV with columns file,wine_id (blank wine_id = not in dataset)")
    ap.add_argument("--queries", help="CSV with columns query,expected_wine_id[,kind]")
    ap.add_argument("--generate", type=int, default=None,
                    help="wines to auto-generate typed queries for, 5 queries each (default: 100, 0 = none)")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--threshold", type=float, default=80.0)
    ap.add_argument("--model", default="claude-opus-5-5")
    ap.add_argument("--effort", default="medium", choices=["low", "medium", "high", "xhigh", "max"])
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--limit", type=int, help="only the first N photos")
    ap.add_argument("--no-leave-one-out", dest="leave_one_out", action="store_false")
    ap.add_argument("--out", default=str(HERE / "reports"))
    args = ap.parse_args()

    if args.mode in ("photos", "all") and not args.photo_dir:
        ap.error("photo_dir is required for photos / all")
    if args.generate is None:
        args.generate = 100

    db = XWines(args.dataset)
    out = Path(args.out) / f"{dt.datetime.now():%Y%m%d-%H%M%S}-{args.mode}"
    out.mkdir(parents=True, exist_ok=True)

    photo_rows, photo_meta, typed_rows = [], {}, []
    if args.mode in ("photos", "all"):
        photo_rows, photo_meta = run_photos(args, db)
        write_csv(out / "photos.csv", photo_rows)
    if args.mode in ("typed", "all"):
        typed_rows = run_typed(args, db)
        write_csv(out / "typed.csv", typed_rows)
    text = write_report(out, args, db, photo_rows, photo_meta, typed_rows)
    print(text.split("### ")[0] if len(text) > 4000 else text)
    print(f"\nReport: {out / 'report.md'}")


if __name__ == "__main__":
    main()
