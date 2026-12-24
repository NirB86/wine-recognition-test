# A second photo of the same bottle, simulated: other framing, tilt, light, colour cast, focus, camera.
import random, sys, os
from PIL import Image, ImageEnhance, ImageFilter
src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
rnd = random.Random(7)
for f in sorted(os.listdir(src)):
    im = Image.open(os.path.join(src, f)).convert("RGB")
    for k in range(3):
        w, h = im.size
        s = rnd.uniform(0.82, 1.0)
        cw, ch = int(w * s), int(h * s)
        x, y = rnd.randint(0, w - cw), rnd.randint(0, h - ch)
        a = im.crop((x, y, x + cw, y + ch)).rotate(rnd.uniform(-7, 7), resample=Image.BICUBIC, expand=False, fillcolor=(40, 40, 40))
        a = ImageEnhance.Brightness(a).enhance(rnd.uniform(0.7, 1.3))
        a = ImageEnhance.Contrast(a).enhance(rnd.uniform(0.8, 1.2))
        a = ImageEnhance.Color(a).enhance(rnd.uniform(0.75, 1.25))
        r, g, b = a.split()
        t = rnd.uniform(-0.08, 0.08)  # warm or cool light
        a = Image.merge("RGB", (r.point(lambda v: min(255, v * (1 + t))), g, b.point(lambda v: min(255, v * (1 - t)))))
        a = a.filter(ImageFilter.GaussianBlur(rnd.uniform(0, 1.5)))
        z = rnd.uniform(0.5, 1.2)
        a = a.resize((max(16, int(a.width * z)), max(16, int(a.height * z))))
        a.save(os.path.join(out, f"{f[:-5]}_{k}.jpeg"), quality=rnd.randint(55, 85))
print("done")
