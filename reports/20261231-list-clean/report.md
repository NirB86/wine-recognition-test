# Cleaning the wine list (31 Dec 2026)

The AI reader test showed wines from shops and shoppers (Open Food Facts, supermarket lists) whose names make
no sense on screen ("Château Dubory | 2010", "La | Mascota Malbec 2014", "Allini | Erbsen mit Pariser Karotten")
or that copy an X-Wines wine. `scripts/clean_list.py` fixes three kinds, only in those sources (X-Wines is left
as it is):

| Step | Wines | Example |
| --- | --- | --- |
| Not wine, taken out with its barcode | 85 | sangria, mulled wine, jam, balsamic vinegar, mineral water, liqueur, alcohol-free drinks |
| Copies merged into their X-Wines wine (barcode and saved ids move to it) | 193 | "Champagne Taittinger / Champagne brut réserve" → "Taittinger / Brut (Réserve) Champagne"; "La / Mascota Malbec 2014" → "Mascota Vineyards / La Mascota Malbec" |
| Name that said nothing, replaced by the colour | 83 | "Pisse-Dru / 2011" → "Pisse-Dru / Red" |

111,739 wines → 111,461.

**Guards against wrong merges**, each added after reading all the proposed pairs: the colour in the name or
type must agree ("Sancerre Red" is not "Sancerre Blanc"), the producer's own words must be in the copy, and
a number that isn't a year blocks a merge ("Porto 10" is a 10-year tawny). "Vino" is kept as a name (Carmel Vino).
A bare-year wine merges into its producer's only X-Wines wine of that colour ("Château Clos Fourtet / 2002").

**Checks.** Right wine first on the reader test photos is unchanged (real 100 of 148, clear 97, Hebrew 32): the
test already counted a copy as a hit, so this clean-up shows in what people see, not in that score. Unit tests and
the browser test pass.

Wines people saved under a merged id move with them (`moved` in wines.json); a removed non-wine stays in the
cellar of whoever saved it, with its details.

## Israeli supermarket wines: their producer

412 wines from the Israeli supermarket price lists had no producer: the price list writes it only inside the
Hebrew name, or not at all. `scripts/israeli_producers.py` fills it in where a sign is sure:

| Sign | Wines | Example |
| --- | --- | --- |
| The producer's Hebrew name is in the text | 47 | "Merlot (היוצר בראשית מרלו)" → Hayotzer; "Cabernet (גאטו נגרו קברנה)" → Gato Negro (Chile) |
| A series only one Israeli winery has | 41 | "Classic Merlot" → Barkan; "Private Collection" → Carmel; "Vision", "Impression" → Teperberg |

Of these 88, 43 were copies of a wine the list already had, and merged into it. Before a merge, the colour and the
grapes the Hebrew names must agree, so "Impression (סנגובזה אימפרשן)", a Sangiovese, did not merge into the
Impression Rosé. A series two wineries share ("Estate": Dalton and Tishbi) is left alone. Two vermouths
(Martini Rosso, Martini Extra Dry) were taken out. Eight imported brands' Hebrew names were added to the Hebrew
search ("גאטו נגרו", "בלו נאן", "דון חוליו"…).

322 still have no producer: their Hebrew brand names ("פאלאס", "אימפריאל", "שגיב") are not known well enough to
name a producer with certainty. 111,461 → 111,416 wines. Right wine first on the test photos is unchanged.
