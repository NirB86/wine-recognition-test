# Winery name on the label (30 Dec 2026)

Two rules, after the usual matching:

1. **Winery on the label:** when a wine's winery name is on the label, also inside words run together
   ("TOECORMONS", "VEUVEEMILLE"), it gets +5 over the leading wine, but only when:
   - the leading wine's own winery isn't on the label;
   - part of the wine's own name was read too;
   - its grape doesn't clash with the grape read.
   Words that don't count: ones the leading wine's name explains, words on every label ("Grand", "Saint",
   "Reserva", "serve"), and place names ("Argentina Mendoza" is typed as a winery in the list).
2. **Colour on the label:** with one colour word read ("BLANC", "ROSADO", "TINTO"), wines of another
   colour lose 5. Sparkling words are left out: "brut rosé" is listed as either.

A first version without these checks won 10 and lost 5; each loss was read by hand and ruled out.

Measured offline on the saved readings (no new photos read):

| Set | First pick before | After | In top 5 |
|---|---|---|---|
| 100 clear test labels | 77 | 77 (one more right wine under a second entry: Aurora Chardonnay) | 89, unchanged |
| 148 real bottle photos | 58 | 62 | 86, unchanged |
| 32 Hebrew labels | no top pick changed | | |

Won: Martinez Palacios, Cormons, Veuve Emille, Tesco Simply Zinfandel. No pick got worse: every changed
pick was read by hand.

## Why real photos still miss (148, read by hand after the change)

The test set's answers come from Open Food Facts entries; many differ from what the label shows.

- About 15 photos are unreadable: blur, glare, or the back of the bottle. Nothing of the wine was read.
- About 5 aren't wine at all (a snack, soup, peas, mulled wine, Calvados).
- About 20 picks match what the label shows while the test expects another entry: a store's own
  brand ("Carrefour" for Terre d'Italia, "Iper", "Selex", "Marque Repère"), or another entry of the same wine.
- About 16 picks are the same wine under a second entry in the list (Moët Impérial Brut, Quirky Bird).
- About 25 are real mistakes: mostly a close wine of another winery or colour.
