# Why the AI reader missed real bottles, and what changed (31 Dec 2026)

Data: the AI reader test (`.github/workflows/reader-test.yml`) run on 31 Dec with Claude Haiku: 280 photos,
$0.08. Claude's readings are now kept (`reader-test-readings.json`), so the matching can be tuned again here
without paying for new reads.

## Result, right wine first

| Photos | Before | After |
| --- | --- | --- |
| clear (100) | 97 | 97 |
| real shop photos (148) | 95 | 100 |
| Hebrew (32) | 32 | 32 |

## What changed

1. **The producer Claude reads counts** (`src/lib/recognize.ts`, end of `matchWords`). Before, the producer and
   the wine name were one loose search, so "Peñascal Sparkling Rosado" found a New Zealand sparkling rosé. Now a
   producer named in the list lifts its wines, as a producer read in full on the phone already did.
2. **Wines that contradict the reading step back** (`readFitsFirst`): another colour or grape than Claude read
   (-15: a producer's Fiano when the label says Negroamaro), another country (-5, smaller because the list's
   own country is sometimes wrong).
3. **When both readers agree, the phone's wine stays first** (`aiList` in `src/lib/sureness.ts`). The AI's
   search scores every wine higher, so its list used to replace the phone's even when the phone was right
   (Veuve Emille became Veuve Clicquot, Fot-li became Lustau). Now, if the phone's first wine is in the AI's
   top five within 6 points of its first, it stays first.

Tried and not kept: a larger producer bonus for Claude's readings (+15 to +30): real photos +1, clear -2.

## The 48 real photos still missed (sorted by hand, approximate)

- About 13: the app's answer is the right bottle; the test's answer is a badly named duplicate or the store-brand
  entry of the same wine (Terre d'Italia for "Carrefour Moscato d'Asti", Mascota Vineyards for "La | Mascota").
- 4: no readable wine label (a soup, mulled wine, two photos with no words read).
- About 17: supermarket own brands (Lidl, Tesco, Carrefour, Marque Repère…) that are not in the wine list.
- About 14: wrong, mostly the right producer but another of its wines (Ruinart, Höfling, Martúe), or a misread
  name.

So on bottles whose wine is in the list, the app now finds the right one first about 9 times in 10. Store brands
are the main gap; they are best covered by the add-a-wine flow and the shared list.

Caution: the three rules were tuned on these same 148 photos, so part of the gain may not carry over to new
bottles. The scan log of real scans is the check.
