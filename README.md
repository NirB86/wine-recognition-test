# Wine recognition test

> The app itself, **Vendange**, is in [`app/`](app/README.md). This README covers the recognition test that came first.

A test that runs before the app exists. It checks how well we can identify a wine in X-Wines from:

1. **A label photo:** a Claude vision model reads producer, wine name and vintage, then a fuzzy search finds the wine in X-Wines.
2. **A typed partial name:** what a person types in a shop, such as `tilleuls`, `casa valduga orig`, or a typo.

Each run writes a folder `reports/<time>-<mode>/` with `report.md` (summary plus one row per photo) and `photos.csv` / `typed.csv` (everything, including the top 5 matches).

## Setup

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python get_data.py --photos   # Full 100K wine list + 1,007 Slim label photos from the authors' Drive
```

For photos you also need Claude API credentials: `ant auth login   # or set ANTHROPIC_API_KEY`. Typed-name tests make no API calls.

Cost of the photo test: each photo is one request to Claude Opus 5.5 (about 2K input tokens, plus output and thinking). Expect very roughly 1–4 cents per photo, so $10–40 for all 1,007 Slim photos. Start with `--limit 20`. Server-side refusal fallback is on: if a safety classifier ever declines a photo, the API retries it on another model in the same call.

## Run

```bash
# Label photos: 100 Test photos (in data/ already) or 1,007 Slim photos (get_data.py --photos)
.venv/bin/python recognition_test.py photos data/XWines_Test_100_labels
.venv/bin/python recognition_test.py photos data/XWines_Slim_1K_labels --limit 20

# Your own photos, with a truth file (see below)
.venv/bin/python recognition_test.py photos ~/wine-photos --truth truth.csv

# Typed names: auto-generated partial queries for 100 wines, plus your own list
.venv/bin/python recognition_test.py typed
.venv/bin/python recognition_test.py typed --queries queries.example.csv

# Both
.venv/bin/python recognition_test.py all data/XWines_Test_100_labels
```

Useful options: `--dataset` (any X-Wines wine CSV; default is Full 100K once downloaded, else Test 100), `--threshold` (default 80), `--limit N` (first N photos only), `--effort low|medium|high` (vision model effort), `--model`.

Label readings are cached in `cache/` by image and model. Re-running after a change to the matching rules costs nothing.

## Results

| Result | Meaning |
| --- | --- |
| correct | The best match scored at least the threshold and is the right wine |
| wrong | The best match scored at least the threshold and is a different wine |
| ambiguous | The query fits several wines equally well, the right one among them (e.g. `Pinot Noir`). For autocomplete this is fine: it is in the suggestion list |
| not found | No wine scored at least the threshold, but the wine is in the dataset |
| not found (expected) | The wine is not in the dataset, and the search correctly said "not found" |
| unscored | No expected answer is known for this photo; the match is shown but not judged |

Two more columns:

- **Rank:** where the right wine appears in the top 5 (`-` = not in the top 5). For a search-as-you-type list, top 5 matters more than top 1.
- **Leave-one-out:** the same search again with the right wine removed from the dataset. A good search now says "not found". If it confidently returns another wine instead, that is a **FALSE MATCH**: what would happen with a wine that is missing from X-Wines, and the worst case for "Have I tasted it?".

The vintage is only reported, not scored. X-Wines has no ground truth for which vintage a photo shows. The `vintage_in_xwines` column says whether the vintage read is in that wine's vintage list.

## Truth and query files

`truth.csv`: which wine each photo shows. Leave `wine_id` empty for a wine you know is not in X-Wines; the right answer is then "not found".

```csv
file,wine_id
IMG_0412.jpg,100062
IMG_0413.jpg,
```

Without a truth file, a photo named after a WineID (`100062.jpeg`, as in the X-Wines samples) is checked against that wine; any other photo is `unscored`.

`queries.csv` for typed names: `query,expected_wine_id[,kind]`. See `queries.example.csv`.

## How matching works

`xwines_match.py`, with no ML:

- Text is lowercased, accents and punctuation are removed, and short words such as *de, la, des* are dropped.
- Candidates come from a fast fuzzy search (rapidfuzz) plus every wine with a word starting with a query word, so `tillu` finds *Tilleuls*.
- Score (0-100): each query word is matched to the wine's closest word (exact, prefix, or ≤ 1–2 letters off), weighted by how rare the word is in the dataset. A word in no wine at all counts as strong evidence against a match. A smaller part of the score rewards covering the wine's whole name. Agreeing country or wine type adds a point or two.
- Conflicts cost points: different grape in the name (Origem Merlot vs Origem Carmenere), different colour (red vs white), and different words for the same thing: Branco vs Tinto, Kabinett vs Spätlese, 10 vs 20 Years, Brut Rosé vs Brut.
- Photos search with producer + wine name first. If that scores below 90, they also try all the text read from the label.

## First results (typed names, Full 100K, Dec 21 2026)

1,014 queries: 5 generated for each of 200 random wines, plus `queries.example.csv`.

| Query kind | Correct | In top 5 | Leave-one-out ok |
| --- | --- | --- | --- |
| full name, no accents | 100% | 100% | 80% |
| winery + unfinished word (`casa valduga orig`) | 78% | 98% | 58% |
| typo in rarest word (`trote chateau`) | 64% | 88% | 46% |
| wine name only (`Pinot Noir`, `Barolo`) | 58% | 74% | 40% |
| rarest word only (`sandeman`, `tilleuls`) | 46% | 76% | 22% |

Overall: 69% correct, 30% ambiguous, 1% wrong, under 1% not found; right wine in the top 5 for 87%. Nearly every miss is a query that fits several wines, not a search failure. For a search-as-you-type list, the top 5 is the number that matters.

What this means for the app:

- **Show a list, not one answer.** A short typed name usually fits several wines. The spec's plan to search the personal collection first will resolve many of these.
- **Missing wines are the risk.** With a full name whose wine is not in X-Wines, 20% of searches confidently return a sibling instead (Hermitage Blanc instead of Selection Hermitage Blanche, a different Kabinett). The "Have I tasted it?" screen should show what was matched and make "not this one, add a private wine" one tap away.
- **Israeli wines are thin:** 246 of 100,646 wines (0.24%), from 57 wineries, mostly Galilee and Judean Hills. Some entries carry Hebrew names in brackets, and at least one is garbled (Hebrew typed on an English keyboard layout). A Hebrew query matches only where the dataset has Hebrew text; a Hebrew transliteration of an English name (`גליל מאונטן ירון`) is not found. Israeli wines will need private entries or another source.

The label-photo test has not been run yet: it needs a Claude API key (see Setup).

## Data

- `data/XWines_Test_100_wines.csv`, `data/XWines_Test_100_labels/`: the Test version from the [X-Wines repo](https://github.com/rogerioxavier/X-Wines), 100 wines and one label photo each, named by WineID.
- `data/XWines_Full_100K_wines.csv`, `data/XWines_Slim_1K_wines.csv`, `data/XWines_Slim_1K_labels/` (1,007 photos, named by WineID): from the [authors' Google Drive](https://drive.google.com/drive/folders/1LqguJNV-aKh1PuWMVx5ELA61LPfGfuu_), via `get_data.py`. All versions have the same columns, and Slim/Test wines are all in Full, so photos can be tested against the full 100K list.

X-Wines is free to use; publications must cite: de Azambuja, R.X.; Morais, A.J.; Filipe, V. *X-Wines: A Wine Dataset for Recommender Systems and Machine Learning.* Big Data Cogn. Comput. 2023, 7, 20.
