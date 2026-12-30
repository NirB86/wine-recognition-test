# Photos for the AI reader test (scripts/reader_test.ts), as the app sends them: at most 1568 px, JPEG 88.
# The clear and Hebrew labels are in the repository; the real bottle photos are Open Food Facts' (ODbL),
# fetched from their image server, slowly.
#   python3 scripts/reader_photos.py <out folder>
import io, json, sys, time, urllib.request
from pathlib import Path
from PIL import Image, ImageOps

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
rows = json.load(open("tests/reader-set/sets.json"))
UA = {"User-Agent": "CorkinoReaderTest/1.0 (label test set, low volume)"}
done = failed = 0
for r in rows:
    dest = out / (Path(r["file"]).stem + ".jpg")
    if dest.exists():
        done += 1; continue
    try:
        if "photo" in r:
            data = Path(r["photo"]).read_bytes()
        else:
            data = urllib.request.urlopen(urllib.request.Request(r["url"], headers=UA), timeout=60).read()
            time.sleep(0.5)
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
        im.thumbnail((1568, 1568))
        im.save(dest, "JPEG", quality=88)
        done += 1
    except Exception as e:
        failed += 1
        print("skip", r["file"], type(e).__name__)
print("photos", done, "failed", failed)
