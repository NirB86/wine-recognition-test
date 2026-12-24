# Free recognition improvements (24 Dec 2026)

Four changes, all free and all on the phone. Measured on the 100 X-Wines test labels, read by the app
itself in a browser in this session; the reads were identical to the earlier baseline run (100 of 100).

## 1. Prefer well-known wines on near ties

The wine list now carries how well known each wine is: `pop` = round(log2(1 + ratings)) from the 21
million ratings in X-Wines (`XWines_Full_21M_ratings.zip`, same Drive folder as the wines; added by
`scripts/add_popularity.py`). The best-known wine gets +3 points, an unknown one nothing.

| | right first | top 5 | weighted by how often each wine is drunk: right first |
| --- | --- | --- | --- |
| before | 48 | 60 | 22.6% |
| with popularity | 47 | 60 | 23.5% |

On the plain count it is a wash (one wine lost, none lost from the top 5). The test labels are close to a
random pick of wines (median 116 ratings, against 58 for the whole list), while real bottles are mostly the
well-known ones: the top 10% of wines hold 61% of the ratings. Weighted that way it helps a little. Most
misses of well-known wines are bad reads (a few letters of the producer), which no tie-break can fix.

## 2. Prefer your cellar, friends' wines, and Israeli wines in Hebrew

Your own wines already had +3. Added: +2 for wines your friends tasted or shared, +1 for Israeli wines when
the app is in Hebrew. Neither changes anything on the test labels (no friends, no Israeli wines there),
which is what they should do for a bottle that isn't one of those.

Tried and dropped: preferring the countries you drink most. With a cellar that is 60% French and 30%
Italian it lost 2 wines (47 to 45), although 44 of the test wines are French or Italian. Those countries have
the most wines, so the bonus raised the wrong ones.

## 3. Learn from confirmed scans

On "Yes, this one" (and when a scan becomes a private wine) the words read are kept for that wine
(`lib/learned.ts`, three readings per wine). A later scan that reads most of the same words, three at least,
one of them distinctive (not a grape, region or country word, and in fewer than about 700 wine names), brings
that wine up, scored by how much was read again. Shared with everyone through `supabase/community.sql`
(`label_words`, needs that part of the file run again) when you share your wines.

## 4. Recognise a label seen before from the picture

Each confirmed label keeps a small fingerprint: a 16x16 picture of its light and dark (normalised, so a
brighter or dimmer photo doesn't matter) and of its colours (`lib/labelPrint.ts`, about 3 KB, on the phone
only, never shared). A new photo is compared at five framings and small shifts. Labels saved before this
existed are fingerprinted from their photos in the background.

Picture alone, on 300 simulated re-photos (`scripts/augment.py`: other framing, tilt up to 7°, light,
colour cast, blur, size, JPEG quality), with 50 of the 100 labels saved:

| re-photos of a saved label found | wrong wine | a label never saved "found" |
| --- | --- | --- |
| 79 of 150 | 0 | 3 of 150 |

As a look-alike can be wrong, the picture alone never makes a scan sure: when the words agree it adds 12
points, when they don't it adds the wine to the list, just below "sure".

## Together, on re-scans

The 100 labels were confirmed once (original pictures), then each re-photo was read again by the app and
matched (`scripts/learnbench.ts`, output in `learnbench.txt`).

| all 100 in your cellar | right first | top 5 | sure and right | sure but wrong |
| --- | --- | --- | --- | --- |
| words only (before) | 34 | 48 | 8 | 14 |
| + your cellar (was already there) | 46 | 52 | 16 | 8 |
| + learned words | 49 | 54 | 24 | 8 |
| + label picture | 69 | 73 | 18 | 8 |
| + both | **70** | **73** | 25 | 8 |

With only every other label confirmed, the 50 never confirmed come out exactly as before (16 right first, 24
in the top 5), and no confident wrong pick is added.

## Limits

- The re-photos are simulated from catalogue pictures; a real second photo of a bottle (curved glass,
  reflections, another angle) will match less often. The scan log now records the words read and any picture
  match, so real scans can check this.
- First-time scans are unchanged in practice (47-48 of 100 right first): these changes help with bottles
  you, or friends, have seen before, and with well-known wines on near ties.

The scripts in `scripts/` were run from a scratch folder; their paths point there.

## Later the same day: clues in order (after a real Carmel "Vino" scan went wrong)

A phone scan read "CARMEL VINO ya jar yao wn 2025" and offered Yao Ming, Jaro and a Pommard. Carmel's
wines are in the list (its "Vino" isn't), but the stray letters each matched another wine's name as well as
"carmel" matched Carmel's, and the Hebrew on the label ("לבן חצי יבש") was ignored because it held no
known name. Matching now takes the clues in order:

1. **The text, producer first.** A producer whose whole name is read lifts its wines by 5 points; the
   words of the cuvée rank them. Two- and three-letter words weigh at most a little (they are mostly
   misread fragments), and a two-letter word matches only exactly ("ya" is not "yao").
2. **The label's language.** Words only one language uses ("vinho", "imbottigliato", "mis en bouteille",
   "trocken", "bodega") point to its countries (`lib/labelLanguage.ts`); Hebrew letters point to Israel, now
   even when no known name is among them. A clue worth up to 8 points, not a filter. On the 100 test
   labels it spoke on 12 and was right on 11 (the 12th, a Brazilian "vinho", still gives Brazil some weight).
   The Hebrew reader ran on 91 of the English labels and took Hebrew as a clue on 1, which changed nothing.
3. **The picture**, against labels confirmed before (above). Recognising the logo of a producer nobody has
   photographed would need a library of logos, which there isn't.

| | right first | top 5 |
| --- | --- | --- |
| 100 test labels in the app, before | 48 | 60 |
| after | 47 | 62 |
| re-scans of labels seen before, all clues | 70 | 75 |

The Carmel reading now gives Carmel's wines first (`scripts/carmel.ts`). The first, blurrier reading of that
bottle ("CARMEY ... carman") still doesn't: no producer came through. Two Carmel names carried English typed
on a Hebrew keyboard ("בשרצקך" for "carmel"); `scripts/fix_hebrew_layout.py` removed those words.
