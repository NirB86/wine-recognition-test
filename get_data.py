#!/usr/bin/env python3
"""Download X-Wines files from the authors' Google Drive into data/.

  python get_data.py            # Full 100K wine list (~5 MB zip) + Slim 1K wine list
  python get_data.py --photos   # also the 1,007 Slim label photos (~150 MB)

The Test version (100 wines + 100 label photos) is already in data/, from the X-Wines GitHub repo.
"""
import argparse
import zipfile
from pathlib import Path

import gdown

DATA = Path(__file__).resolve().parent / "data"
FILES = {  # Drive file id -> name, from https://drive.google.com/drive/folders/1LqguJNV-aKh1PuWMVx5ELA61LPfGfuu_
    "1my7LdDN2eNT7l7hJERH42EQ_TZikfrWu": "XWines_Full_100K_wines.zip",
    "1KJgeogB7vyagpEyv1ih4844TSRfZ0d9D": "XWines_Slim_1K_wines.csv",
}
PHOTOS = {"1XrL8eJ_Og_lxj6GBfz29UmkHfizKEAsA": "XWines_Slim_1K_labels.zip"}

ap = argparse.ArgumentParser()
ap.add_argument("--photos", action="store_true")
args = ap.parse_args()
DATA.mkdir(exist_ok=True)
for fid, name in {**FILES, **(PHOTOS if args.photos else {})}.items():
    out = DATA / name
    if not out.exists():
        gdown.download(id=fid, output=str(out), quiet=False)
    if out.suffix == ".zip":
        with zipfile.ZipFile(out) as z:
            z.extractall(DATA)
        out.unlink()
print("Done:", ", ".join(sorted(p.name for p in DATA.iterdir())))
