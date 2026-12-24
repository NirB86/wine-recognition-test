# Real bottle photos from Open Food Facts for wines in our list (their barcodes), as a test set.
import json, random, sys, time, urllib.request, collections
from pathlib import Path
out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
d = json.load(open(sys.argv[1])); C = d["cols"]; T = d["tables"]
idx = {i: n for n, i in enumerate(C["id"])}
by = collections.defaultdict(list)
for code, wid in d["barcodes"].items():
    if wid in idx: by[T["country"][C["country"][idx[wid]]]].append((code, wid))
quota = {"France": 40, "Germany": 25, "Italy": 25, "Spain": 20, "": 15}
rnd = random.Random(11)
pick = []
for country, items in by.items():
    rnd.shuffle(items)
    pick += items[: quota.get(country, 5)]
UA = {"User-Agent": "WineLabelTest/1.0 (test set, low volume)"}
def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read()
meta = []
for code, wid in pick:
    try:
        p = json.loads(get(f"https://world.openfoodfacts.org/api/v2/product/{code}.json?fields=code,product_name,brands,image_front_url,countries_tags"))["product"]
        url = p.get("image_front_url")
        if not url: continue
        full = url.replace(".400.jpg", ".full.jpg")
        img = get(full)
        (out / f"{wid}.jpg").write_bytes(img)
        meta.append({"id": wid, "code": code, "name": p.get("product_name"), "brands": p.get("brands"), "url": full})
    except Exception as e:
        print("skip", code, type(e).__name__)
    time.sleep(0.8)
json.dump(meta, open(out.parent / "meta.json", "w"), ensure_ascii=False, indent=1)
print("photos", len(meta), "of", len(pick))
