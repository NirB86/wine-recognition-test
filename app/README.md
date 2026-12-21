# Wine memory (app)

A phone web app (PWA) that answers "Have I tasted it?" from a label photo or a typed name. It is built from SPEC.md and the mockups.

## What it does

- **Search:** type part of a name and get suggestions as you type, or photograph a label. Both search all 100,646 X-Wines wines on the phone, plus your private wines.
- **Have I tasted it?** First you confirm the vintage. The app never guesses it. Then it answers *You've tasted this vintage*, *You've tasted another vintage*, or *New to you*, with your ratings and notes.
- **Private wines:** a wine that isn't in X-Wines can be added with its name, producer, colour, country, region, grapes and label photo.
- **Tasting:** an overall rating out of 5 stars with halves (the only required field), plus appearance, aromas, intensity, palate, finish, date, place, people, food, occasion, photos and notes. *Save now, finish later* keeps an unfinished tasting.
- **Want to try:** a list of wines you want to taste, per vintage.
- **Wine card:** grape, style, alcohol and food from X-Wines.
  - An auto summary labelled *Auto summary · not verified*.
  - The region and winery story from Wikipedia, with a link to the source.
  - A mini map, similar wines (same grape and region, or same grape from another country), and a Google search link.
- **Collection:** filter by colour, country, grape and status, and search your notes, places, people and food.
- **Find by style:** filter by colour, country and grape. Your own wines come first, then X-Wines. Over 10 results, the app asks for another criterion.
- **Map ("wine passport"):** your countries and regions on OpenStreetMap.
- **Offline and backup:** search and your collection work offline. Settings has export and import of everything, photos included, as one JSON file.

Your data lives on the phone, in the browser's IndexedDB. There is no account yet; see *Not done yet*.

## Deploy (Vercel, free plan)

1. On vercel.com, choose **Add New → Project** and import `NirB86/wine-recognition-test`.
2. Set **Root Directory** to `app`. The framework is detected as Vite.
3. Under **Environment Variables**, add:
   - `ANTHROPIC_API_KEY`: your Claude API key (console.anthropic.com). It stays on the server.
   - `APP_PASSCODE`: any password you choose. The app sends it with each label photo, so strangers can't use your key.
   - Optional: `CLAUDE_EFFORT` (`low` by default, for speed; `medium` or `high` read harder labels more carefully, but more slowly), `CLAUDE_MODEL`.
4. Deploy, then open the site on your phone.
5. On the phone, open ⚙ **Settings**, enter the passcode, and choose **Save**.
6. Use the browser's *Add to Home Screen*.

Each label photo is one Claude request, roughly 1–4 cents. Search, the collection and the map cost nothing.

## Develop

```bash
npm install
npm run dev          # http://localhost:5173; /api/claude works too if the two env vars are set
npm test             # search engine (compared with the Python test's 1,014 queries) and the server function
npm run build && npx vite preview --port 4173 &
node tests/e2e.cjs   # walks every screen at 390×844 in Chromium, with /api/claude stubbed
```

`public/data/wines.json` is the X-Wines Full list in a compact form (19 MB, 2.4 MB compressed). The phone downloads it once and keeps it. To rebuild it, run `python ../get_data.py`, then `npm run build-data`.

## Code map

| Path | Purpose |
| --- | --- |
| `api/claude.ts` | Server function: reads a label photo, writes the summary |
| `src/lib/matcher.ts`, `normalize.ts` | The search, ported from `../xwines_match.py` |
| `src/lib/search.worker.ts` | Holds the 100K wines in a background thread |
| `src/lib/db.ts`, `types.ts` | Collection, vintages, tastings, photos (Dexie / IndexedDB) |
| `src/lib/regions.ts`, `components/RegionHero.tsx` | Region colours, landscape drawings and flags |
| `src/lib/wiki.ts`, `geo.ts` | Wikipedia stories; region positions (OpenStreetMap Nominatim, cached) |
| `src/screens/*` | One file per screen |

## Not done yet

- **Sync and account (Supabase):** the spec plans it. Until then, use Export / Import in Settings to back up or move to another phone.
- **Label reading against the real API:** it isn't tested with real photos yet, because the build environment had no Claude key. Run `python ../recognition_test.py photos data/XWines_Test_100_labels --limit 20` with a key to measure it.
- **Israeli wines:** X-Wines has only 246 of them. Missing ones go in as private wines.
