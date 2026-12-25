# A new label reader, tested on real phone photos

24 December 2026. Free: nothing paid, no key, everything runs on the phone.

## Real photos instead of catalogue pictures

All earlier tuning used the 100 X-Wines test labels: clean catalogue pictures. For a test closer to
real life, `scripts/fetch_real_photos.py` took the front photos of 148 wines in our list from
Open Food Facts (photos taken by people on their phones: whole bottles on tables, close-ups, glare,
curved labels). Their barcodes tie each photo to the right wine. `real-photos.json` lists them
(Open Food Facts, ODbL; the photos are not in the repository).

On these, the app found the right wine first **24 times in 148**: far below the 47 in 100 on
catalogue pictures. Two causes:

1. **The text reader.** Tesseract reads plain print well, but not script or styled lettering:
   "ALTOS" came out "Alvos", "Heida" as "Ze dg Yegine". On 39 photos it read almost nothing.
2. **The "is this a wine?" picture check** said no to 45 of the 148 wine photos (on 7 of them the
   right wine was first). Fixed the same day: the picture alone no longer hides the guesses, it adds a
   note (commit "Scan: the picture alone no longer hides the guesses").

## The new reader

PaddleOCR's PP-OCRv3 models (Apache 2.0), run with ONNX Runtime Web (MIT), in a worker
(`src/lib/paddleOcr.ts`, `paddle.worker.ts`). Two steps: a model marks where text is; each line is
cut out, straightened and read by a second model. 28 MB, fetched on the first scan and kept on the
phone; never part of the app's install.

Measured first with the RapidOCR Python package (`scripts/both_readers.ts` and the offline
benchmark `scripts/offbench.ts` replay the app's own matching), then with the app's own code in
Node (`scripts/read_node.ts`), then in the browser (`scripts/appbench.cjs`).

| Right wine first / in the top 5 | Real photos (148) | Catalogue labels (100) |
|---|---|---|
| Tesseract alone (before) | 24 / 36 | 47 / 61 |
| New reader alone (Node) | 59 / 81 | 62 / 84 |
| New reader + Tesseract's surer words (Node) | 59 / 82 | 68 / 90 |

The two readers make different mistakes, so the app runs both side by side and keeps all of the new
reader's words and Tesseract's words read with confidence 70 or more. If the new reader can't load
(no connection on the first scan), the scan goes on with Tesseract alone.

**Hebrew.** The new reader doesn't know the Hebrew alphabet. The Hebrew Tesseract pass stays, and now
also runs when the top two wines are within 5 points: on a bilingual Teperberg label the Hebrew
words ("קברנה... פטיט סירה") tell two Teperberg Vision wines apart.

**Words run together.** The new reader sometimes loses the spaces in small print:
"ROSSOCLASSICOSUPERIORE", "ABADIADEARAGON" (89 such words on the real photos). The matcher now cuts
them into words of the wine list (`Matcher.split`): two-letter pieces only as joining words
(de, du, la…), at most one misread piece, and only if close to a listed word. Offline:
real photos 56 → 58 first, 79 → 88 in the top 5; catalogue 72 → 75, 88 → 90.

## Final, in the browser (the app as deployed)

| Right wine first / in the top 5 | Before | Now |
|---|---|---|
| Real phone photos (148) | 24 / 36 | **56 / 85** |
| Catalogue labels (100) | 47 / 61 | **74 / 89** |
| Hebrew test labels (32) | 31 / 32 | 31 / 32 |

On 200 photos of other things (ImageNet), 187 still get the "not a wine" note or screen (186 before);
2 now show a match that looks sure (0 before).

A scan takes about 3 s instead of 1.6 s (median, on this computer; phones are slower). The
first scan also downloads the reader.

## Later the same day: distant bottles and sideways lettering

Looking at the real photos that read almost nothing: whole bottles far away (the label a small part of
the picture), lettering running up the label ("BRANCO", "Grimalda") and a bottle lying down. The
reader (`readLabel` in `src/lib/paddleOcr.ts`) now takes two more steps:

- When the lines read fill under 30% of the picture, that area (plus a margin) is read again,
  enlarged. Cut from the full-size photo it did no better than from the app's 1568-pixel copy, so
  the copy is used.
- When under five words were read and some text boxes run up or down, the picture is read turned a
  quarter each way. Only with such boxes: Hebrew labels also read few words, and turning them only
  cost time (1.4 → 4.4 s on the Hebrew labels before this rule; 2.2 s after).

Reader alone, in Node: real photos 59 → 63 first, 87 → 92 in the top 5; catalogue unchanged.
In the browser, with everything:

| Right wine first / in the top 5 | Before this step | After |
|---|---|---|
| Real phone photos (148) | 56 / 85 | 57 / 87 |
| Catalogue labels (100) | 74 / 89 | 74 / 89 |
| Hebrew test labels (32) | 31 / 32 | 31 / 32 |

Median scan 3.3 → 3.6 s on real photos. A small step: most far-away photos now read words, but
often not enough of them.

## Then: the misses where the words were read

Of the misses where some of the right wine's words were read, many were the same wine listed twice:
an Open Food Facts copy next to the X-Wines wine ("Jean Biecher Riesling 2013" and "Jean Biecher
Riesling"); the app picked the other copy. `scripts/merge_off_twins.py` merges 101 such pairs
(same producer, same name once years, the producer's name, places and filler are left out, same
type; ambiguous ones are left alone). The barcode moves to the wine kept; `moved` in the list keeps
the old ids, so links still open the wine and each phone moves wines saved under an old id once
(`src/lib/moved.ts`, with tastings, bottles, photos and taught barcodes).

Counted with the moved ids, the real photos give 59 right first and 87 in the top 5, both before and
after the merge: the app already landed on the right wine's other copy. What changes is what people
see: one entry per wine instead of two near-identical ones.

Tried and not kept: cutting words run together from 7 or 8 letters instead of 9 (no gain), and
dropping Open Food Facts wines whose "producer" is only place or grape words (too many real
châteaux named after places).

The rest of these misses are mostly not fixable from the words read: store brands as the producer
(Tesco, Carrefour, Marque Repère), several wines of one producer with the distinguishing word not
read, and entries with almost no name ("Wein", "Rioja").

## Then: Israeli wines

The list had 246 Israeli wines; Carmel, the largest winery, had five. Open Food Facts has almost none
(19 Israeli wine rows in the whole export, mostly without names), and Wikipedia refused this
session's requests. So `scripts/israeli_wines.tsv` adds 61 well-known lines by hand (Carmel Selected,
Private Collection, Appellation; Teperberg Impression, Essence, Legacy; Tabor Adama, Har Tavor;
Segal's Rehasim; Black Tulip; Jezreel Argaman…), as their own source (origin 4, removable), with
their Hebrew line names. On 18 typed label readings of such wines (Latin and Hebrew, clean words,
not photos): 18 right first, against 2 before. Real photos, catalogue labels and the 32 Hebrew labels
are unchanged (59, 74, 31 right first).

## What's left

Of the 63 real photos where the right wine isn't in the top 5:

- 28 read little or nothing of the wine (13 under three words): mostly whole bottles far away, the
  label small in the picture. Next: find the label in the photo and read it enlarged.
- 14 read the producer's name but missed the wine, and 21 read some of the wine's name: the matching
  can do better there (several wines of one producer; a producer named differently in our list).
- Hebrew is still Tesseract only.
- These are wines in our list. A wine that isn't gets the "Not sure" screen and a drafted private wine.
