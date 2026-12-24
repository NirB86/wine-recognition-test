#!/usr/bin/env python3
"""Remove Hebrew words that are English typed on a Hebrew keyboard ("בשרצקך" is "carmel") from wine
names in public/data/wines.json: a Hebrew word whose keys spell one of the name's English words.
Real Hebrew ("מרלו") stays. Safe to run again.  python3 app/scripts/fix_hebrew_layout.py"""
import json
import re
from pathlib import Path

P = Path(__file__).resolve().parent.parent / "public" / "data" / "wines.json"
KEYS = dict(zip("קראטוןםפשדגכעיחלךףזסבהנמצתץ", "ertyuiopasdfghjkl;zxcvbnm,."))
HE = re.compile(r"[\u05d0-\u05ea]+")


def fix(name: str) -> str:
    latin = set(re.findall(r"[a-z]+", name.lower()))
    wrong = {w for w in HE.findall(name) if len(w) >= 3 and "".join(KEYS.get(c, "?") for c in w) in latin}
    if not wrong:
        return name
    out = re.sub(r"[\u05d0-\u05ea]+", lambda m: "" if m.group(0) in wrong else m.group(0), name)
    out = re.sub(r"\(\s*\)", "", re.sub(r"\(\s+", "(", re.sub(r"\s+\)", ")", re.sub(r"\s{2,}", " ", out))))
    return out.strip()


d = json.loads(P.read_text())
names = d["cols"]["name"]
changed = [(n, fix(n)) for n in names if fix(n) != n]
d["cols"]["name"] = [fix(n) for n in names]
P.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
for a, b in changed:
    print(f"{a}  ->  {b}")
print(f"{len(changed)} names fixed")
