// Copies the free on-device text reader (Tesseract) into public/ocr, so the app serves it itself:
// no outside server, and it works offline once used. Runs before each build.
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '..', 'public', 'ocr');
fs.mkdirSync(out, { recursive: true });
const from = (p) => require.resolve(p);
const files = [
  from('tesseract.js/dist/worker.min.js'),
  // The phone downloads only the one that fits it.
  ...['lstm', 'simd-lstm', 'relaxedsimd-lstm'].map((v) => from(`tesseract.js-core/tesseract-core-${v}.wasm.js`)),
  from('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'),
  // Hebrew, read only when the English reading finds no sure match (lib/ocr.ts).
  from('@tesseract.js-data/heb/4.0.0_best_int/heb.traineddata.gz'),
];
for (const f of files) fs.copyFileSync(f, path.join(out, path.basename(f)));
