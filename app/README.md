# Vendange (app)

Vendange (French for the grape harvest) is a phone web app (PWA) that answers "Have I tasted it?" from a label photo or a typed name. It looks like a cellar notebook: paper, ink, handwritten notes, and your bottles as a wall of labels. It is built from SPEC.md and the mockups.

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

Your data lives on the phone, in the browser's IndexedDB, so the app works offline. With an account (optional, see *Sync with Supabase*), it is also kept in your own Supabase project and is the same on every phone.

## Deploy (GitHub Pages + Supabase, free)

The app is on GitHub Pages: https://nirb86.github.io/wine-recognition-test/. Each push to `main` that changes `app/` rebuilds it (`.github/workflows/pages.yml`).

Label photos are read by the Supabase function `claude` (`supabase/functions/claude`, using the shared `src/server/claude.ts`). It holds the Claude key and only answers users signed in to the project, so there's no passcode.

1. In Supabase: **Edge Functions → Secrets**, add `ANTHROPIC_API_KEY` (from console.anthropic.com). Optional: `CLAUDE_EFFORT` (`low` by default, for speed; `medium` or `high` read harder labels more carefully, but more slowly), `CLAUDE_MODEL`.
2. On the phone: open the site, ⚙ **Settings → Account and sync → Create account**, and confirm the email.
3. Add the app to the home screen (iPhone: Share → *Add to Home Screen*; Android: ⋮ → *Add to Home screen*).

After changing the function's code, deploy it again with `scripts/deploy-function.sh` (it needs a Supabase access token).

Each label photo is one Claude request, roughly 1–4 cents. Search, the collection and the map cost nothing.

### Or: Vercel

`api/claude.ts` runs the same code as a Vercel function. Import the repo on vercel.com with **Root Directory** `app`, add `ANTHROPIC_API_KEY` and `APP_PASSCODE` (any password you choose), deploy, and enter the passcode in the app under ⚙ Settings → *Using your own Vercel server instead*.

## Sync with Supabase (optional, free plan)

This repo is already connected to its project (`app/src/lib/syncConfig.ts`), with the schema loaded, so on a deployed site sync only needs **Settings → Create account**. The steps below are for a new project.

1. On supabase.com, create a new project. Any name and region will do.
2. Open **SQL Editor**, paste all of [`supabase/schema.sql`](supabase/schema.sql), and choose **Run**. This creates one table and a private photo folder, and only your account can read either.
3. Open **Authentication → URL Configuration** and set **Site URL** to the app's address. The confirmation email links there.
4. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key. The anon key is meant for apps; on its own, it can read nothing of yours.
5. Choose one way to give the app the URL and key:
   - In Vercel, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then redeploy. Every phone is then connected already.
   - Or in the app, open ⚙ Settings → *Account and sync* and paste them on each phone.
6. In ⚙ Settings, choose **Create account** with your email and a password, and confirm the email.
7. On your other phones, choose **Sign in**.
8. Keep it to yourself: in Supabase, turn off **Authentication → Sign In / Providers → Allow new users to sign up**.

How it works:

- **When it syncs:** a few seconds after each change, when the app opens or comes back online, and every 5 minutes. You can also choose *Sync now*.
- **Offline:** everything keeps working; changes go up later.
- **Conflicts:** if the same tasting is edited on two phones, the later edit wins.
- **First sign-in:** wines already on a phone go up then.
- **Signing out:** keeps the wines on the phone.
- **Inactive projects:** a free Supabase project pauses after a week without use. The data is kept, and *Restore* in the Supabase dashboard brings it back. Until then, the app keeps working on the phone.

## Develop

```bash
npm install
npm run dev          # http://localhost:5173; /api/claude works too if the two env vars are set
npm test             # search engine (vs. the Python test's 1,014 queries), server function, sync change tracking
npm run build && npx vite preview --port 4173 &
node tests/e2e.cjs   # walks every screen at 390×844 in Chromium, with /api/claude stubbed
```

Sync test: two phones against a local Supabase (needs Docker).

```bash
npx supabase start   # then run supabase/schema.sql in its database
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=<anon key it prints> node tests/sync-e2e.cjs
```

`public/data/wines.json` is the X-Wines Full list in a compact form (19 MB, 2.4 MB compressed). The phone downloads it once and keeps it. To rebuild it, run `python ../get_data.py`, then `npm run build-data`.

## Code map

| Path | Purpose |
| --- | --- |
| `src/server/claude.ts` | Server code: reads a label photo, writes the summary |
| `supabase/functions/claude/` | Runs it on Supabase, for signed-in users |
| `api/claude.ts` | Runs it on Vercel, with a passcode |
| `src/lib/matcher.ts`, `normalize.ts` | The search, ported from `../xwines_match.py` |
| `src/lib/search.worker.ts` | Holds the 100K wines in a background thread |
| `src/lib/db.ts`, `types.ts` | Collection, vintages, tastings, photos (Dexie / IndexedDB) |
| `src/lib/sync.ts`, `supabase/schema.sql` | Account and sync |
| `src/lib/regions.ts`, `components/RegionHero.tsx` | Region colours, landscape drawings and flags |
| `src/lib/wiki.ts`, `geo.ts` | Wikipedia stories; region positions (OpenStreetMap Nominatim, cached) |
| `src/screens/*` | One file per screen |

## Inside Claude

When the app runs inside Claude (the preview artifact) and no Vercel passcode is set, label photos and wine descriptions go to Claude on the viewer's own account (`src/lib/ai.ts`). The first time, Claude asks the viewer to allow it. Both paths use the same instructions, from `src/lib/prompts.ts`.

## Without Claude

When Claude can't read a photo (no key, not signed in, offline), the app reads the words on the label itself with a free text reader that runs on the phone (`src/lib/ocr.ts`, Tesseract, about 7 MB downloaded the first time it's needed). It reads words, not meaning: on the 100 test labels the right wine came first 42 times, and the right producer 49 times ([report](../reports/20261222-ocr/report.md)). The search box also has a **Paste** button for text copied with the phone's own Live Text or Google Lens, which reads better.

## Not done yet

- **Label reading against the real API:** it isn't tested with real photos yet, because the build environment had no Claude key. Run `python ../recognition_test.py photos data/XWines_Test_100_labels --limit 20` with a key to measure it.
- **Israeli wines:** X-Wines has only 246 of them. Missing ones go in as private wines.
