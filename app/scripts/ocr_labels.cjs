// Reads every test label with Tesseract (the free reader that would run in the app), saves the text.
// Usage: npm i --no-save tesseract.js @tesseract.js-data/eng && node scripts/ocr_labels.cjs ../data/XWines_Test_100_labels ocr.json
// Then: OCR_JSON=ocr.json OCR_REPORT=report.md npx vitest run tests/ocr-measure.test.ts
const { createWorker, createScheduler } = require('tesseract.js');
const fs = require('fs'), path = require('path');
const dir = process.argv[2], out = process.argv[3];
(async () => {
  const sched = createScheduler();
  for (let i = 0; i < 4; i++) {
    const w = await createWorker('eng', 1, { langPath: path.dirname(require.resolve('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz')), gzip: true });
    sched.addWorker(w);
  }
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.jpeg')).sort();
  const res = {}; const t0 = Date.now();
  await Promise.all(files.map(async (f) => {
    const t = Date.now();
    const { data } = await sched.addJob('recognize', path.join(dir, f), {}, { text: true, blocks: true });
    res[f.replace('.jpeg', '')] = { text: data.text, conf: data.confidence, ms: Date.now() - t, words: (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((w) => [w.text, Math.round(w.confidence)])))) };
  }));
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log('read', files.length, 'labels in', Math.round((Date.now() - t0) / 1000), 's');
  await sched.terminate();
})();
