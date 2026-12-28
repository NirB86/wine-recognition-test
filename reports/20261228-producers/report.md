# The producer read in full, even on a busy label (28 Dec 2026)

Measured offline with the exact words the app read in a browser from three sets of labels:
the 100 X-Wines test labels, 148 real bottle photos, and 99 simulated re-photos.

## What was wrong

A winery whose whole name is read on the label lifts its wines (`withProducers` in `lib/recognize.ts`).
When a label "named" more than three producers, the app took the reading as noise and used none of them.
But many small wineries in the list are called by words printed on ordinary labels: "Vineyards", "Valle",
"Collection", "Mount", "Produit de France", "Jerez". So busy labels such as Emiliana's Coyam ("COYAM ...
Valle de Colchagua ... EMILIANA ORGANIC VINEYARDS") lost their producer, and an "Organic" wine from Italy
came first.

## What changed

- With more than three producers read, the app keeps up to three, the most specific first: a name of more
  words first ("Herederos del Marqués de Riscal" before "Marqués"), then one fewer producers share.
- A name contained in a longer one read on the same label is left out ("Latour" in "Louis Latour").
- A producer known only by words many other producers share, or by words found in the names of 40 or
  more other wines (places such as "Jerez"), doesn't count.
- 48 added wines have label text as their winery ("Grand vin de Bordeaux", "Vin rouge", "Appellation
  Bordeaux Contrôlé"). They stay in the list but never count as a producer read.
- The bonus for a producer read in full went from 5 to 8 points.
- With three or fewer producers read, nothing changes.

## Results

| | right first | in the top 5 |
| --- | --- | --- |
| 100 test labels, before | 76 | 90 |
| 100 test labels, after | **78** | 90 |
| 148 real photos, before | 58 | 87 |
| 148 real photos, after | **60** | **88** |
| 99 re-photos | 34 | 51 (no change) |

Top picks that changed on real photos: better on 6 (Coyam, Larroudé, Peñascal, Altano, Les Caractères,
Grand Theatre), worse on 2. On both of the worse ones a village printed as the address is also a winery's
name ("Jongieux" for Domaine Saint-Romain, "Elciego" for Marqués de Riscal). Hebrew labels: no change.

Tried and dropped: counting each word of the wine's own name read by how rare it is ("Santenay" more
than "Rouge"); it lost one or two labels at every weight tried.

## What is left

Most remaining misses are readings where the name itself didn't come through ("Blitauadiami" for
Suduiraut, "llariababel" for Maria Izabel). Those need a better photo, not better matching. The scan log
on the phone (Settings, Scan log, Export) lists them; sending it through Feedback is the quickest way for
real misses to reach the wine list.
