# The free phone reader, improved

The 100 test labels (`data/XWines_Test_100_labels`), read by the same text reader and model the app ships
(Tesseract, `app/public/ocr`), then searched with the app's own search. The right wine is the label's X-Wines ID.

| How the label is read and searched | Right wine first | In top 5 | Right producer first | Nothing found |
| --- | --- | --- | --- | --- |
| Before: picture as is, every word searched (the old app) | 41 | 51 | 50 | 4 |
| Grey, contrast stretched, every word | 39 | 55 | 52 | 2 |
| Enlarged to 1800 px, every word | 35 | 50 | 42 | 0 |
| Enlarged, plus turned a quarter when little is read | 35 | 49 | 42 | 0 |
| Grey, noise words dropped | 44 | 58 | 53 | 3 |
| **Now: as is + grey, words pooled, noise dropped** | 50 | 62 | 61 | 2 |

What made the difference:

- **Reading each picture twice**, as is and in contrast-stretched grey, and pooling the words. Each version
  catches words the other misses (light text on dark labels, faint print).
- **Dropping noise.** A word is kept if it is in the wine list, or close to a word in it (the search corrects
  misreadings itself, "warlborough" finds Marlborough). Words like nothing in the list ("fll", "Sia") go.
  Two-letter words are kept only when the reader is at least 60% sure.

What did not help: enlarging the picture (more noise read), turning it (few test labels are sideways), searching
only the biggest words (big decorative letters are the ones most often misread), a stricter word-confidence bar.

## In the real app

The same 100 labels sent through the app in a browser (camera screen, then Photos), scored from the app's new
scan log: **45 right first, 57 in the top 5**, none failed, median 0.65 s a label on this machine (a phone is slower).
The browser prepares the pictures slightly differently from the measuring script, so it reads a little less;
the earlier figure for the app was 42 right first and 50 in the top 5 (`reports/20261222-ocr`).

These are product shots, square and close. Photos taken with the bottle camera are now read from the **label cut
out at full camera sharpness** (the whole photo is read too when the cut gives too little). That should help real
bottles most, but there are no real bottle photos in the test set to measure it: the scan log (Settings → Scan log)
is there to measure it on real bottles.

Per label: `labels.md`. To repeat:

```bash
cd app && npm i --no-save sharp && node scripts/ocr_bench.cjs ../data/XWines_Test_100_labels /tmp/ocr raw grey
OCR_JSON=/tmp/ocr/raw.json,/tmp/ocr/grey.json OCR_FILTER=vocab OCR_REPORT=/tmp/ocr/report.md npx vitest run tests/ocr-measure.test.ts
```
