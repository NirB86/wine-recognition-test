# Reading Hebrew labels on the phone

**Problem.** The phone's text reader (Tesseract) only had English. An Israeli label with no English
(Barkan, Dalton, Yatir, Tabor in Hebrew only) read as noise, so the right wine was never suggested.

**Change** (app/src/lib/ocr.ts, app/src/screens/Scan.tsx):
- English reading as before. When it finds no sure match (best score under 80), or the reader was sure
  of fewer than two words, the label is read again with the Hebrew pack (0.6 MB, loaded then).
- The Hebrew reader uses "sparse text" layout (labels are scattered words, not a page) and reads the
  picture as it is, then, if that gave fewer than two known names, a black-and-white version with the
  light evened out (each pixel against the average of a wide area around it). With uneven light across
  a label, the reader's own contrast step, and any single cutoff for the whole picture, can see no text
  at all. As is, then evened out: all 32 test labels read; a single cutoff (contrast stretch, or Otsu)
  lost the three unevenly lit ones.
- When the English reader finds no words at all, the Hebrew reader is tried before giving up.
- The Hebrew words become the wine list's names (app/src/lib/hebrewNames.ts): grapes, wineries,
  regions and common label words (רזרב Reserve, קלאסיק Classic), allowing one misread letter
  ("נליל" for "גליל"). A region or "Israel" weighs on the search.
- Used only when the Hebrew reading finds at least two known names; otherwise the English result stands.

**Test labels.** No photos of Hebrew-only labels were available, so 32 labels were drawn for 16 real
Israeli wines in the wine list: Hebrew only, and bilingual (Hebrew and English), with four fonts, dark
and light backgrounds, a slight tilt, blur and uneven light. Drawn labels are easier than photos:
real results will be lower.

| Labels | Before (English reader only) | After |
|---|---|---|
| 16 Hebrew only: right wine first / in top 5 | 0 / 0 | 15 / 16 |
| 16 bilingual: first / top 5 | 15 / 16 | 16 / 16 |
| 100 real English label photos, bench (each photo read once): first / top 5 | 39 / 47 | 39 / 47 |

In the app itself (built site in a browser, photos picked from files):

| Labels | Before | After |
|---|---|---|
| 16 Hebrew only: first / top 5 | not measured (English reader: 0 / 0 on the bench) | 15 / 16 |
| 16 bilingual: first / top 5 | — | 16 / 16 |
| 100 real English label photos: first / top 5 | 45 / 57 (last run) | 52 / 62 |
| Median scan time, English photos | 0.6 s | 0.9 s |

The Hebrew words were never used on an English label. Runs vary a little from one to the next (the
reader is not fully repeatable), so 45 → 52 is not a gain from this change; the point is no loss.

**Cost.** The Hebrew pass runs on most weak English readings too (95 of 100 photos), adding a second or
two to those scans. It changes their result only when it finds Hebrew names.

**Still to check.** Real photos of Hebrew labels: the scan log now marks scans where Hebrew was used.
