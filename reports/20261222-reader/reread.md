# Second, enlarged read for weak matches

**Problem.** A real bottle photo of Palazzo della Torre (Allegrini) was not found by the free phone reader.
The saved photo is small (432 px wide). The tall, narrow title font was not read, and the paragraph of
Italian text on the label pulled the search towards other wines.

**Change.** When the first reading's best match scores under 30, the app reads the label again with a
narrow picture enlarged to 1200 px wide (`src/lib/ocr.ts`). The enlarged reading's list replaces the first
only when its best match scores at least 4 points higher. Otherwise the first reading's best stays on top,
and the rest of both lists follow, best first (`src/lib/reread.ts`). The scan log records whether a label was
read twice and the first reading's score.

**Why not always enlarge.** On the 100 test labels, enlarging every picture did worse in Node: 41 right
first, against 50.

## Results (real app in the browser, 100 test labels via Photos)

| Rule | Right first | In top 5 |
| --- | --- | --- |
| Before (one read) | 45 | 57 |
| Second read, used when its score is higher at all | 44 | 57 |
| Second read, used only when 4+ points higher | 46 | 58 |
| ... else both lists fully merged | 44 | 57 |
| **... else first best on top, rest merged (shipped)** | **46** | **57** |

About 1 scan in 4 gets the second read. Median scan time stays about 0.6 s.

## Three real bottle photos (whole saved photos, not the camera's label crop)

| Wine | Before | Now |
| --- | --- | --- |
| Martin Cendoya Reserva 2018 | 1st | 1st |
| Viña Alberdi Reserva 2021 | 1st | 1st |
| Palazzo della Torre 2023 | not in top 5 | 2nd, tied on score with the 1st |

On the phone, the reader gets the label crop at camera resolution, which is sharper than these saved photos.
The scan log will show how real scans do.
