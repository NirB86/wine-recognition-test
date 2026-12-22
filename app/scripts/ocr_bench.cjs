// Reads the 100 test labels with the app's own text reader model, once per picture treatment, and
// saves every word with the reader's confidence. tests/ocr-measure.test.ts then scores each run.
// Usage: npm i --no-save sharp && node scripts/ocr_bench.cjs ../data/XWines_Test_100_labels out-dir [variant…]
// Variants: raw (as is), grey (greyscale + contrast stretch), big (grey, enlarged to 1800 px), big+rot (also
// tries the picture turned a quarter each way when little is read), wraw / wgrey (raw / grey, a narrow
// picture first enlarged to 1200 px wide, as the app does).
const { createWorker, createScheduler } = require("tesseract.js");
const sharp = require("sharp");
const fs = require("fs"), path = require("path");

const [dir, outDir, ...variants] = process.argv.slice(2);
const LANG = path.join(__dirname, "..", "public", "ocr"); // the model the app ships

async function prepare(file, v, rotate = 0) {
  let img = sharp(file).rotate(rotate || undefined);
  if (v.startsWith("w")) {
    // As the app does: a narrow picture (a small label) is enlarged to 1200 px wide before reading.
    const { width } = await sharp(file).metadata();
    if (width < 1000) img = img.resize({ width: 1200, kernel: "lanczos3" });
    if (v === "wraw") return img.png().toBuffer();
    img = sharp(await img.png().toBuffer());
  }
  if (v === "raw") return img.png().toBuffer();
  img = img.greyscale().normalise({ lower: 1, upper: 99 });
  if (v === "inv") img = img.negate({ alpha: false });
  if (v.startsWith("big")) img = img.resize({ width: 1800, height: 1800, fit: "inside", kernel: "lanczos3", withoutEnlargement: false });
  return img.png().toBuffer();
}

const wordsOf = (data) => (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((w) => [w.text, Math.round(w.confidence), w.bbox.y1 - w.bbox.y0]))));
const good = (words) => words.filter(([t, c]) => c >= 60 && /\p{L}{3,}/u.test(t)).length;

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const sched = createScheduler();
  for (let i = 0; i < 4; i++) sched.addWorker(await createWorker("eng", 1, { langPath: LANG, gzip: true }));
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".jpeg")).sort();
  for (const v of variants) {
    const res = {};
    const t0 = Date.now();
    await Promise.all(files.map(async (f) => {
      const read = async (rot) => {
        const { data } = await sched.addJob("recognize", await prepare(path.join(dir, f), v, rot), {}, { text: true, blocks: true });
        return { text: data.text, words: wordsOf(data), rot };
      };
      let r = await read(0);
      if (v.endsWith("+rot") && good(r.words) < 3) {
        for (const rot of [90, 270]) {
          const alt = await read(rot);
          if (good(alt.words) > good(r.words)) r = alt;
        }
      }
      res[f.replace(".jpeg", "")] = r;
    }));
    fs.writeFileSync(path.join(outDir, `${v}.json`), JSON.stringify(res));
    console.log(v, "read", files.length, "labels in", Math.round((Date.now() - t0) / 1000), "s");
  }
  await sched.terminate();
})();
