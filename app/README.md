# Cépage (app)

Cépage (French for a grape variety) is a phone web app (PWA) that answers "Have I tasted it?" from a label photo or a typed name. It looks like a cellar notebook: paper, ink, handwritten notes, and your bottles as a wall of labels. It is built from SPEC.md and the mockups.

## What it does

- **Scan a label:** hold the bottle inside the bottle-shaped frame; it turns green when the label fills it. The phone reads the words itself (free, offline once loaded), checks it is a wine at all, and lists the closest wines. When it isn't sure, each wine shows **what to look for on the bottle** ("Look for “Ardanza”", "No “Gran” on the label"). Or type part of a name, in Latin letters or Hebrew. Both search all 112,280 wines of the wine list (X-Wines, Open Food Facts, Israeli supermarkets, kosher lists) on the phone, plus your private wines.
- **Scan a receipt:** on the Cellar tab, "Bought wine? Scan the receipt": photograph a shop or supermarket receipt and the wines on it go into the cellar in one tap, with how many and the price (and the shop, if you type it). Read on the phone in Hebrew and English (`lib/receipt.ts`, `screens/Receipt.tsx`): a barcode the wine list knows (Israeli receipts print one on every line; 7,228 known, from Open Food Facts and the supermarket price files) names the wine for sure, since the Hebrew reader often misreads the words; else the line's words are looked up and kept only if they name the wine itself (its producer or its own name, not just a grape or a colour). The shop's name and address at the top, totals, payment lines and anything that isn't wine (bread, milk) are dropped and never kept. Wine lines that match nothing can be added as your own wine, and go with the shared scan log (when sharing is on) so missing wines can be added to the list.
- **Supermarket prices and kosher:** a wine the Israeli supermarkets sell shows its price under its name, cheapest chain first (*₪31.90 at Osher Ad · ₪32.80 Rami Levy…*, with the size when it isn't 750 ml and the date of the prices), and a *Kosher* mark when a source says so: the OU Passover guide, Royal Wine, a name or a supermarket product name that says כשר, or an Israeli winery that is kosher throughout (Barkan, Carmel, Recanati, Teperberg, Golan Heights…, `KOSHER_WINERIES` in `scripts/build_shelf.py`). Search has a *Kosher only* chip. The data is `public/data/shelf.json` (`lib/shelf.ts`), built from the last 7 daily price files by `python3 scripts/build_shelf.py <israeli-supermarket-prices>/data`; the *Refresh supermarket prices* GitHub job rebuilds it every Sunday and deploys when it changed. The same job also reads the chains' branch price files (`scripts/fetch_branches.py`, with il-supermarket-scraper and the price repo's parser): up to 25 branches per chain, wines only, the typical (median) branch price per chain, kept in `scripts/data/branch_wines.csv.gz`; a wine's branch price comes before the online one, since that's what you pay in the shop. From GitHub's servers Shufersal, Rami Levy, Yochananof, Osher Ad and Tiv Taam answer; Victory, Yeinot Bitan/Carrefour and Hatzi Hinam refuse servers abroad and are skipped. The screen says your branch may differ. Prices also show on scan results, and the file is kept for offline use. On 31 Dec 2026: 1,358 wines with prices, 4,102 marked kosher.
- **Invited to dinner?** (a tile on the Sommelier tab, `#/bring`): what's being served (or *Not sure: for the hosts*), up to how much (₪50/80/120/200) and kosher, and three supermarket bottles that fit, one per winery: by how well each goes with the food (`lib/pairing.ts`, a clash is never picked), how well it fits your taste once you rated 3 wines (`lib/match.ts`), how much drinkers like it, and a price that looks like a gift rather than the cheapest bottle. Each shows the cheapest chain and a line to say as you hand it over. Rules in `lib/bring.ts`, on the phone, no AI.
- **Friends and sharing** (Settings → Friends and sharing; needs `supabase/community.sql`, run once in the SQL editor):
  - *Shared wine list:* wines you add and barcodes you teach are searchable by everyone (facts only, never who, ratings or notes). On by default; can be turned off.
  - *Friends:* send your invite link; once your friend accepts, each of you sees the other's stars (or stars and notes, or nothing: each person chooses) on the wine's screen, a "% same taste" and "friends loved" in the taste profile. Never place, people or photos.
  - *Scan log:* off by default. When on, the words read and the wine chosen (no photos) go to the `scan_reports` table, for the app's owner to improve reading.
  - Until the SQL is run, the app says so in that section and everything else works as before.
- **Labels with Hebrew:** when Hebrew is seen on a label, or an Israeli winery's name is read in full ("CARMEL"), the list holds Israeli wines (and your own). A foreign wine stays only when it matches well (80, or 40 when only a name was read, since "Alexander" is also on foreign labels). The rest is filled with Israeli wines matching the words read. An Israeli winery's name read with one letter wrong ("CARMEY") brings its wines. Before, an unknown Israeli label could bring Italian or Spanish wines sharing a stray word (`israeliFirst` in `src/lib/recognize.ts`).
- **Cuvée numbers, own names, sideways lines:** a number printed as a cuvée number ("#8", "No. 5", "N°3") lifts the wine with that number among the wineries at the top ("Dadá Art 8" for a Finca Las Moras label with "#8"). A wine whose own name was read in full ("VINO" for Carmel Vino) gets 2 points over a sister wine that only shares the winery's name ("Carmel Ridge Red"). A label with enough words but some lines running up or down is also read turned, keeping only lines read surely (90%) with a new word: 1 in 10 of the 148 real photos, one more in the top 5. Re-reading the text area enlarged more often (when it fills up to 45% or 60% of the photo, against 30%) did not help, so it stays as it was.
- **Recognized:** when the first wine scores at least 35 and leads the next by 15 points or more, the title says *Recognized*, the wine carries a green *Recognized* mark and is already selected: one tap on *Yes, this one*. On 280 real phone photos 74 were marked and 67 of them right; 3 of the other 7 were the same wine listed under another name (`SURE` in `src/screens/Scan.tsx`).
- **Winery read, wine not:** when the first three wines are one winery's, within 10 points, and none of the first wine's own words was read (the wine's name is often lower on the label, out of the photo), the title asks *Which Teperberg wine?* and a note says to check the wine's name or grape on the label.
- **Not a wine:** a photo where the picture check doubts a wine and the reader is sure of fewer than two real words (four letters or more, at 85%) gets *Not a wine?* and no guesses, with *It is a wine: show the closest wines anyway*. On 180 photos of other things (animals, furniture, food) guesses went from 180 to 11; on 148 real wine photos 7 were hidden, none of them with the right wine among its guesses (`checkWine` in `src/lib/notWine.ts`).
- **Several bottles in one photo:** when a photo (not the bottle camera) gives no sure match, the app looks for separate columns of words, one per bottle. It reads each from the full-size photo on its own and lists the best wine of each: "4 bottles in this photo. Which one?" On a kitchen-table photo of four Israeli and Argentinian bottles it found all four, three of them the right wine (`readBottles` in `src/lib/ocr.ts`). The raw words read are no longer shown on the scan screen, only the vintage.
- **Barcode:** switch the camera to *Barcode* and point it at the back label. A barcode you taught, or one of the 6,722 Open Food Facts barcodes or 537 Israeli supermarket barcodes, opens the wine at once. An unknown one asks for a photo of the front label, and is saved on the wine you then pick (it syncs with the wine). Read with the browser's own reader where there is one (Android Chrome), else ZXing (Apache-2.0), loaded only in barcode mode.
- **Not in the list:** *None of these: add it as a private wine* is filled in from the words read: a known producer, region and country, colour and grapes, and the rest as the name.
- **Home: the glass.** One glass of wine, shaped for the wine in it: a wide Bordeaux bowl for a red, a smaller bowl for a white, a flared rim for a rosé, a flute with rising bubbles for sparkling, a small glass for dessert wine and port. *Swirl to smell*: draw circles on the glass and the smells to look for appear, the ones you noted before or else the grape's typical ones. *Pour to rate*: drag up or down; how full the glass is answers *How much did you enjoy it?* (a quarter: *Not for me*, full: *Loved it*), and *Save* opens the tasting with that answer picked. Your bottles stand on a shelf below (the one to open next, the rest in stock, wines you want, your latest): tap one to pour it. The dashed bottle scans a new one. Keyboard: Enter swirls, the arrow keys pour. A red *Scan* button sits in the header, always in sight (the shelf can be below the fold on a phone), and a line under the wine's name says what the glass is for; the shelf has a caption (*Your wines: tap a bottle to pour it into the glass*).
  - New to wine: a practice glass (nothing saved) and three short steps, *Swirl*, *Pour to rate*, *Your own bottle*, each saying why in plain words. *Hide tips* turns them off; *How does the glass work?* brings them back.
  - The full list (labels, list, by country, search) is the **My wines** tab.
- **Your sky** (the Tastings tab, *Sky / List*): every wine you tasted is a star, all on one screen with nothing to drag. Brighter and bigger means you loved it; the tint is its colour. Wines tasted with the same people, or else at the same place, are joined into a constellation (*With Dana*, *Golan*). Tap a star for the date, your rating, who and where, and the wine. A twinkling *Drink soon* star is a bottle you own that is due this year or next. With tastings over several years, one year shows at a time (*All years* shows everything). *List* is the full journal with search, filters and sort; the choice is remembered.
- **What do you feel like?** A taste wheel, from the glass and from the search: eight families in plain words (red fruit, dark fruit, citrus, flowers, spice, oak & vanilla, earth, honey), each with one line on what it's like and where it's found. Drag or fling it and it stops on one; the arrows and the arrow keys turn it a step. It shows your wines with that taste (aromas you noted count first, then what the grape usually has) and a grape known for it that you haven't had, linked to Find.
- **Have I tasted it?** First you confirm the vintage. The app never guesses it. Then it answers *You've tasted this vintage*, *You've tasted another vintage*, or *New to you*, with your ratings and notes.
- **Private wines:** a wine that isn't in X-Wines can be added with its name, producer, colour, country, region, grapes and label photo.
- **Tasting:** stars out of 5 (the only required field) and four quick closed questions (what you liked, body and finish, the meal, the temperature). *Expert* adds appearance, aromas, intensity and palate. Then *You may also like* suggests wines from your answers.
- **Ask the sommelier** (the Sommelier tab): which wine to buy. First it asks where you are (typed: countries are suggested after two letters, no long list; asked once and remembered, changeable). Abroad, when the phone's time zone names another country than the saved one, it asks once *Are you in France now?* (*Yes* switches; *No, still in Israel* is remembered for that country, so a new trip asks again; `travelAsk` in `lib/sommMemory.ts`, no location permission). In France, Italy, Spain and the US it then asks *Where in France?* (the wine areas, with their big cities as hints: *Rhône and Beaujolais · Lyon, Avignon*). Each kind of wine has home areas per country (`lib/areas.ts`: Pinot Noir in Burgundy and Alsace, Nebbiolo in Piedmont, Albariño in Galicia, Pinot Noir in Oregon…), and a wine's area comes from its region or appellation (Margaux → Bordeaux). Picks go nearest first: a kind at home in your area, then next door, then elsewhere in your country, then anywhere in it, then abroad; the sommelier insists on its kind from its home in your country (Pinot Noir from Burgundy when you're in Lyon: "Pinot Noir is at home in Burgundy, next door"), or on a kind you haven't tried that is at home there. A place that makes little wine (under 100 wines in the list: the UK, Japan, Belgium…, or "not listed") gets global picks, each kind from its classic home (Malbec from Argentina, Sauvignon Blanc from New Zealand). An insist line that names a place ("From volcanic Santorini") is used only for a bottle from there; otherwise the card gives the wine's own words and the food's rule, then, in two or three taps, the occasion (dinner, a date, a party, barbecue or beach, a celebration, a gift, relaxing), the food, and your taste only if the app doesn't know it yet (3 rated wines or the taste quiz). Three picks, each a real wine from the list, the best known first and from your country when it makes one: *Made for you* (food and moment, weighted by what you rate highly), *The sommelier insists* (the x factor: a pairing sommeliers swear by for this food or moment, that you haven't tried, with the reason in their words: Tannat with steak, off-dry Riesling with spicy food, bubbles with salty snacks) and *The classic* (the textbook pairing). Each says how to serve it, and *Another wine like this* shows the next of the same kind. Each card is mostly the grape named and from a different winery. The list has no prices, so a wine from a place or with a label that usually means expensive (Champagne, Barolo, Napa Valley, the great Bordeaux and Burgundy villages, Grand Cru, Gran Reserva) gets *A note: usually on the expensive side*, with *Something cheaper like it* when there is one; a wine you've bought shows what you paid (`lib/pricey.ts`). The sommelier remembers, on the phone (`lib/sommMemory.ts`, localStorage): the day after *I'll get this one*, Home and the Sommelier tab ask *How was it?* with one tap on the stars (*Not opened yet* asks again two days later, *Didn't get it* drops it); the rating feeds *Made for you*, and 1–2 stars also count as "not for me" for that kind. *Not for me* on a card swaps in the next kind at once; once, that kind is pushed less and never insisted on; twice, it's gone (*Not for you: … · Undo / Clear* under the cards). Your last answers come back as one tap, *Same as last time*. Every card speaks in the sommelier's voice: each kind of wine has its own line (what it tastes like and why it earns its place), and *The classic* gives the food's pairing rule, or the moment's when there is no food. The food can be typed in words ("lamb curry", "שקשוקה"): `dishKinds` in `lib/pairing.ts` reads it into dish kinds, the screen says what it understood, and stews, duck, pork, creamy dishes, mushrooms, salmon and desserts have insist lines of their own. Before the picks: a bottle you already own that goes with the food (and the moment) is offered first (*In your cellar already*, no need to buy). The season where you are (from the date and the country, with the southern hemisphere's turned round and Israel's long summer) leans the picks fresher in the heat or fuller in the cold, and a red on a hot day gets "15 minutes in the fridge first". *I'll get this one* puts the wine on Want to try, recommended by the sommelier. In Israel, a producer whose wines are in the supermarket price files (Barkan, Carmel, Recanati, Golan Heights, Teperberg…) comes first among the best known and is marked *This producer is in Israeli supermarkets*; it says the producer, not the bottle, since most of those price lines name no producer and matching them to one wine wasn't reliable. Rules on the phone, no AI, free and offline (`lib/sommelier.ts`); a wine that clashes with the food is never picked.
- **Feedback:** the small tab on the screen's edge; drag it up or down either edge and it stays there.
- **First scan:** the reader's files (about 40 MB) download in the background a few seconds after the app opens (not on data saver or 2G), and the reader starts when the camera opens. A first scan on a new phone at 10 Mbit/s went from 25 s to 6 s (`lib/warmup.ts`).
- **Serving:** how to serve each wine (temperature, glass, decanting, food to choose and avoid, the usual drinking window), also on the share picture.
- **Cellar:** bottles in stock, drink-by year (with a *Drink soon* reminder on My wines), where you bought it and the price. Three views: labels, list, by country. Sort and filter, including *Drink soon*, price and notes search.
- **Taste profile:** your grapes, countries and styles, and **Spending**: average and top price, cellar value, whether paying more pays off for you, best value, your shops.
- **Share:** a picture card, or a link a friend opens without the app (*{name} recommends*, with your stars and note if you choose).
- **Want to try:** a list of wines you want to taste, per vintage.
- **Wine card:** grape, style, alcohol and food from X-Wines, the region and winery story from Wikipedia (with the source), a mini map, similar wines and a Google search link.
- **Map ("wine passport"):** your countries and regions on OpenStreetMap. Country outlines are Natural Earth's (world-atlas); Israel is drawn whole, with the Golan Heights, the West Bank and Gaza, from Natural Earth's own Israel point-of-view edition (`src/lib/israelMap.json`, Syria from the same edition), since the default edition left holes where Israeli wineries are.
- **Languages:** English, Hebrew (right to left, Hebrew grape and region names in search), Spanish and French. Prices in ₪, €, $ or £.
- **First time:** a three-page welcome guide (again from Settings → About).
- **Offline and backup:** search and your collection work offline. Settings has *Save a backup* and *Restore a backup*: everything, photos included, in one file.

Your data lives on the phone, in the browser's IndexedDB, so the app works offline. With an account (optional, see *Sync with Supabase*), it is also kept in your own Supabase project and is the same on every phone.

## Deploy (GitHub Pages + Supabase, free)

The app is on GitHub Pages: https://corkino.app/. Each push to `main` that changes `app/` rebuilds it (`.github/workflows/pages.yml`).

Label photos are read **on the phone, for free** (see *Without Claude*). Claude is off in the published build: the app doesn't call it or mention it.

**The AI reader (Claude), for the scans the phone isn't sure of.** The phone always reads first. Only when its
list isn't sure (`src/lib/sureness.ts`) does the app send the photo to Claude, and Claude's list is shown when it
scores higher. The phone's words are still learned with the wine you confirm, so the next scan of that bottle is
found on the phone, for free. When Claude reads a wine the list lacks, the screen names it and *Add this wine*
opens with its details filled in. The model is Claude Haiku 5.5 (`claude-haiku-5-5`), about 0.05 cents a label.

**Signed out and unsure.** When the phone's reader isn't sure and Claude can't help because the user isn't signed in, the scan offers "Sign in for a sharper read": the account form opens on the spot, and once signed in the same photo is read again with Claude (the label cut from the camera is kept for it). On a sure match nothing is shown.

First measure it: **Actions → AI reader test → Run workflow** (`.github/workflows/reader-test.yml`). It needs
the repository secret `ANTHROPIC_API_KEY` (Settings → Secrets and variables → Actions). Claude reads the 280
test photos (`tests/reader-set/`), and the run's Summary compares the phone alone, Claude alone and the app's way,
with the cost. Agreed rule: switch on only if the app's way finds at least 10 more of the real photos.

To switch it on:

1. Supabase **SQL Editor**: run all of [`supabase/ai.sql`](supabase/ai.sql) (daily limits) and all of
   [`supabase/community.sql`](supabase/community.sql) again (safe to re-run).
2. Supabase **Edge Functions → Secrets**: add `ANTHROPIC_API_KEY`. Optional: `AI_DAILY_PER_USER` (30 reads a day
   per person), `AI_DAILY_TOTAL` (500 a day for everyone), `CLAUDE_MODEL`, `CLAUDE_EFFORT` (`low`).
3. Supabase **Edge Functions → Deploy a new function → Via editor**: name it `claude`, paste all of
   [`supabase/functions/claude/paste/index.js`](supabase/functions/claude/paste/index.js), turn **Verify JWT** off
   (the function checks the sign-in itself), and deploy. (`scripts/paste-function.sh` rewrites that file after a
   change; `scripts/deploy-function.sh` deploys with a Supabase access token instead.)
4. Set `VITE_CLAUDE=on` in `.github/workflows/pages.yml`.
5. In the Claude Console, set a monthly spend limit on the account.

Only signed-in users reach Claude, each up to the daily limit; over it, or offline, the phone's list stays.

To use the app: open the site, add it to the home screen (iPhone: Share → *Add to Home Screen*; Android: ⋮ → *Add to Home screen*), and optionally create an account under ⚙ **Settings → Account and sync**.

### Or: Vercel

`api/claude.ts` runs the same code as a Vercel function. Import the repo on vercel.com with **Root Directory** `app`, add `ANTHROPIC_API_KEY` and `APP_PASSCODE` (any password you choose), deploy, and enter the passcode in the app under ⚙ Settings → *Using your own Vercel server instead*.

## Sync with Supabase (optional, free plan)

This repo is already connected to its project (`app/src/lib/syncConfig.ts`), with the schema loaded, so on a deployed site sync only needs **Me → Make a free account** (also offered on a friend's invite link). The steps below are for a new project.

1. On supabase.com, create a new project. Any name and region will do.
2. Open **SQL Editor**, paste all of [`supabase/schema.sql`](supabase/schema.sql), and choose **Run**. This creates one table and a private photo folder, and only your account can read either.
3. Open **Authentication → URL Configuration**, set **Site URL** to the app's address and add it under **Redirect URLs**. The confirmation and new-password emails link there; the app reads the link, signs the person in, or asks for the new password. To let friends start at once, you can turn off **Authentication → Sign In / Providers → Email → Confirm email**.
4. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key. The anon key is meant for apps; on its own, it can read nothing of yours.
5. Choose one way to give the app the URL and key:
   - In Vercel, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then redeploy. Every phone is then connected already.
   - Or in the app, open ⚙ Settings → *Account and sync* and paste them on each phone.
6. In **Me**, choose **Make a free account** with your name, email and a password, and confirm the email.
7. On your other phones, choose **Sign in**.
8. To keep it to yourself instead of sharing with friends, turn off **Authentication → Sign In / Providers → Allow new users to sign up**. Leave it on for friends.

How it works:

- **When it syncs:** a few seconds after each change, when the app opens or comes back online, and every 5 minutes. You can also choose *Sync now*.
- **Offline:** everything keeps working; changes go up later.
- **Conflicts:** if the same tasting is edited on two phones, the later edit wins.
- **First sign-in:** wines already on a phone go up then.
- **Signing out:** keeps the wines on the phone.
- **Scan logs:** shared by default once signed in (from 29 Dec 2026, only scans made after that), with a switch in Settings → Friends to turn it off; only the words read and the wine chosen, never photos. They arrive in `scan_reports`; `scripts/scan_review.py` turns an export into a report of misses.
- **Friend invites:** a friend who opens an invite link without an account gets the sign-up form right there; the invite waits on the phone and is sent once they are signed in.
- **Forgot the password:** the sign-in form sends a reset email.
- **Settings that follow you:** the currency is kept in the account's own profile data (Supabase Auth `user_metadata.prefs`), no table needed. The newer choice wins.
- **Inactive projects:** a free Supabase project pauses after a week without use. The data is kept, and *Restore* in the Supabase dashboard brings it back. Until then, the app keeps working on the phone.

## Develop

```bash
npm install
npm run dev          # http://localhost:5173; /api/claude works too if the two env vars are set
npm test             # search, hints, sync, sharing, drink-by and more (unit tests)
npm run build && npx vite preview --port 4173 &
node tests/e2e.cjs   # walks every screen at 390×844 in Chromium, with /api/claude stubbed
node tests/live-smoke.cjs  # the live site as a first-time visitor (saves nothing); also runs after each deploy
```

Sync test: two phones against a local Supabase (needs Docker).

```bash
npx supabase start   # then run supabase/schema.sql in its database
SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=<anon key it prints> node tests/sync-e2e.cjs
```

`public/data/wines.json` is the wine list in a compact form (20 MB, under 4 MB compressed); the phone downloads it once and keeps it. It holds 112,280 wines (after the 31 Dec clean-up and the supermarket branch wines, `scripts/clean_list.py` and `scripts/israeli_producers.py`):

| Source | Wines | Licence | What it brings |
| --- | --- | --- | --- |
| [X-Wines](https://github.com/rogerioxavier/X-Wines) Full | 100,646 | free (research dataset) | grapes, food, body, acidity, alcohol, vintages |
| [Open Food Facts](https://world.openfoodfacts.org) | 6,722 | ODbL (credit, share-alike) | supermarket wines with barcodes; colour unknown for about a quarter |
| Israeli supermarkets' price files ([collected here](https://github.com/Segalil/israeli-supermarket-prices), MIT) | 1,328 | public by law (Food Law price transparency) | wines sold by Shufersal, Rami Levy, Yochananof, Osher Ad (online and branches) and Tiv Taam (branches), by barcode, named in Hebrew as the chain writes it; winery known for 336, colour for 918 |
| [Wikidata](https://www.wikidata.org) | 30 | CC0 (no conditions) | wines with a named producer that the list lacked (`scripts/wikidata_wines.tsv`, added with `python3 scripts/add_kosher.py wikidata_wines.tsv "Wikidata"`), and the Hebrew names of 32 wineries (`src/lib/hebrewNames.ts`) |

Wines already in X-Wines are skipped, and on a near tie the search prefers X-Wines, which knows more about each wine.

**Wines people add.** A wine someone adds that the list lacks joins the shared list everyone searches (facts only: name, producer, colour, grapes, where from; never who). Signed in, it goes with their synced wines (`shared_wines`); signed out, the add form's "Help Corkino grow" box sends it through `suggest_wine()` (`suggested_wines`). Both need `supabase/community.sql` run once in the SQL Editor (safe to re-run). To hide a wrong suggestion: Table Editor → suggested_wines → untick `shown`. **A new wine reaches everyone only once a second person backs it**: until then it shows to the person who added it and their friends. Backed means another signed-in user confirmed it from a scan, the same wine was suggested twice, or you approved it (Table Editor → `wine_approvals` → Insert row with the wine's `s:…` id). Wines already shared before this rule follow it too, once community.sql is run again.

**Licences.** Open Food Facts allows any use, with credit, and the list built from it stays under ODbL. X-Wines has no formal licence: its page offers it "for wider free use" and requires citing the paper (de Azambuja, Morais & Filipe, BDCC 2023), which the app does in Settings and on each wine. Check that with its authors before commercial use. The 53,769 Wine Enthusiast wines (CC BY-NC-SA 4.0, non-commercial only) were taken out on 24 Dec 2026 (`scripts/drop_source.py "Wine Enthusiast"`) so the list can be used commercially. Wines people had already saved keep their details in their own cellar, still credited on the wine page. `add_sources.py` adds them back only with `--non-commercial-wine-enthusiast <csv>`.

To rebuild: `python ../get_data.py`, then `npm run build-data`, then `python3 scripts/add_sources.py off-wines.tsv`, then `python3 scripts/merge_wineries.py --write`, then `python3 scripts/fix_hebrew_layout.py`, then `python3 scripts/merge_off_twins.py --write`, then `python3 scripts/fix_off_labels.py --write` fixes Open Food Facts wines whose "winery" is label text or a place typed by shoppers ("Grand vin de Bordeaux", "Vin rouge", "Côte de Bourg"). An estate or brand in the name becomes the winery ("Grand vin de Bordeaux | Château galet" becomes "Château Galet | Bordeaux"); wines with only places, grapes and colours in both fields ("Vin rouge | Bergerac") are taken out with their barcodes. Champagne and Cava houses stay. On 28 Dec 2026: 77 fixed, 31 taken out. Recognition on the 100 test labels and 148 real photos was unchanged.

`python3 scripts/add_israeli.py`, then `python3 scripts/add_kosher.py`, then the Royal Wine line above, then `python3 scripts/add_popularity.py XWines_Full_21M_ratings.zip` (from the X-Wines Drive folder, 311 MB); `python3 scripts/add_sources.py --off-filter off-wines.tsv` streams the Open Food Facts export and keeps the wines.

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
| `src/lib/ocr.ts`, `reread.ts`, `bottleFit.ts` | Reading the label on the phone; the bottle frame |
| `src/lib/notWine.ts`, `bottleCheck.ts` | "Not a wine?": words and picture checks |
| `src/lib/tellApart.ts` | What to look for when several wines match |
| `src/lib/recognize.ts` | Matching a scan: words read, near-tie preferences, labels learned |
| `src/lib/learned.ts`, `labelPrint.ts`, `labelMemory.ts` | Bottles seen before: words and picture fingerprints of confirmed labels |
| `src/lib/community.ts` | Friends, the shared wine list, shared scan logs |
| `src/lib/barcode.ts` | Reading barcodes, looking them up, teaching new ones |
| `src/lib/draftWine.ts` | A private wine drafted from the words read |
| `src/lib/scanLog.ts` | Scan log (Settings → For testing), with export |
| `src/lib/hebrewNames.ts`, `i18n.ts` | Hebrew names in search; languages, currency |
| `src/lib/serving.ts`, `suggest.ts`, `tasting.ts` | Serving guide, *You may also like*, the quick tasting |
| `src/lib/shareWine.ts`, `shareCard.ts` | Share by link, share picture |
| `src/screens/*` | One file per screen |

## Inside Claude

When the app runs inside Claude (the preview artifact) and no Vercel passcode is set, label photos and wine descriptions go to Claude on the viewer's own account (`src/lib/ai.ts`). The first time, Claude asks the viewer to allow it. Both paths use the same instructions, from `src/lib/prompts.ts`.

## Without Claude

The app reads the words on the label itself, on the phone, with two free readers side by side (`src/lib/ocr.ts`): PaddleOCR's models run with ONNX Runtime (`src/lib/paddleOcr.ts`, 28 MB fetched on the first scan, `public/paddle/README.md`), which reads script and styled lettering, and Tesseract (7 MB), whose surer words are added, and which reads Hebrew. Words the reader runs together ("ROSSOCLASSICOSUPERIORE") are cut into words of the wine list. It reads words, not meaning, and generic label words (Reserva, Classico, Superiore…) count for little, so the producer and the wine's own name decide. On 148 real phone photos of wines (Open Food Facts) the right wine comes first 56 times and is in the top 5 85 times (24 and 36 with Tesseract alone); on the 100 catalogue test labels 74 and 89. Details: `reports/20261224-label-reader/report.md`. The search box also has a **Paste** button for text copied with the phone's Live Text or Google Lens, which reads better.

**Bottles seen before.** When you confirm a scan, the app keeps the words read and a small picture fingerprint of the label (`src/lib/learned.ts`, `labelPrint.ts`). The next scan of that bottle finds it from either, however badly the words were read: on simulated re-photos of the 100 test labels the right wine came first 70 times instead of 34. The words are shared with everyone when you share your wines (`label_words` in `supabase/community.sql`); the pictures stay on the phone. A scan takes its clues in order: the text (a producer read in full first), the label's language (Hebrew points to Israel, "vinho" to Portugal, "trocken" to Germany…, `src/lib/labelLanguage.ts`), then the picture. On near ties the search also prefers your wines, your friends' wines, well-known wines (from the number of ratings in X-Wines) and, in Hebrew, Israeli wines. Details: `reports/20261224-recognition-free/report.md`.

## Scanning and serving (28 Dec 2026)

- **The camera takes the sharpest look** (`src/lib/steady.ts`). While the bottle fits the outline it keeps the sharpest look of the label (less if the phone was moving, judged on a coarse copy so a hand's tremor doesn't count), and after 0.9 s it takes that look: no waiting for a perfect, still instant, which an iPhone in the hand rarely gives. A blurred look is never taken: after 2.5 s of blur it says to move the phone farther back (phones can't focus up close). It asks for continuous autofocus, and a tap focuses there (Chrome on Android; Safari doesn't let a page steer focus). In Chromium's fake camera a still bottle and a shaking one are both taken after 1.3 s; a blurred one never.
- **Scan results**: a match that is certain (score 95 or more, 15 ahead of the next) opens by itself after 1.6 s, with a button to stay. Otherwise the first guess is bold and marked *Recommended* (or *Recognized* when it leads clearly). On 280 test photos, all 21 certain matches were right.
- **Save this wine?**: leaving a scanned wine without saving it asks whether to keep it (Want to try, a bottle in the cellar, or rate it now); if it was left another way, the home screen asks for 3 days (`src/lib/unsaved.ts`).
- **Serving**: port and other fortified wines are served by style: white port, fino and manzanilla at 6–8 °C, tawny and amontillado at 10–14 °C, ruby, LBV, vintage and oloroso at 14–16 °C, and a port of unknown style chilled at 10–14 °C. Each wine page has *What to expect*: typical aromas of its grapes, the taste (dry or sweet, body, tannin, acidity) and how it feels on the tongue (`src/lib/grapeNotes.ts`; general guidance for the grape, not a tasting of the bottle).
- **Cellar and tastings**: saving a new tasting of a wine with bottles in the cellar asks "Is it still in your cellar?" (opened one, or still have them), in place of a ticked box; with no vintage picked it asks about the vintage you keep. My wines has *In my cellar* and *Tasted* filters. Adding bottles never adds stars: stars come only from a tasting.
- **Home shelf**: every bottle has its name, the one in the glass is marked and named, and the glass says which glass it is and that it changes with the bottle.

## Extra features

Price, shop and drinking window on bottles, and merging two copies of a wine, are behind *Settings → Preferences → Extra features*. The switch is off for new people, so there are fewer buttons while they learn the app, and on for anyone who already saved a price, shop or drinking window. Spending, the drink-soon reminder and the Price / Drink by sorting show up by themselves once there is data for them.

## Wine list clean-up

`python3 scripts/merge_wineries.py` (add `--write` to save) merges spellings of the same winery within a country: "Yatir" and "Yatir Winery", "Galil Mountain" and "Galil Mountain Winery (יקב הרי גליל)". When one spelling carries a Hebrew name, it is kept, so Hebrew search finds all of that winery's wines. "Domaine", "Château" and "Tenuta" count as part of the name, because they can mark different estates. Run it after rebuilding the list.

`python3 scripts/merge_off_twins.py --write` merges an Open Food Facts wine into its X-Wines twin (same producer, same wine once years, the producer's name, places and filler like "AOC" are left out, same type): "Jean Biecher Riesling 2013" and "Jean Biecher Riesling". 101 such pairs. The barcode moves to the wine kept, and `moved` in the list keeps the old id: links still open the wine, and each phone moves wines saved under an old id once (`src/lib/moved.ts`, with their tastings, bottles, photos and taught barcodes).

`python3 scripts/add_israeli.py` adds well-known Israeli wine lines the list lacked, from `scripts/israeli_wines.tsv` (405 wines: Carmel Selected, Private Collection and Appellation; Teperberg Impression, Essence and Legacy; Tabor Adama, Har Tavor and Malkiya; Segal's Rehasim and Fusion; Black Tulip; Jezreel Argaman and others; on 25 Dec 2026 Ramat Negev Kadesh Barnea Rosé, Carmel Vino, Ashbel Semi Dry White, Recanati Marawi, Galil Mountain Ela, Binyamina Reserve, Castel "C", Lewinsohn Garage de Papa, Netofa, Clos de Gat Ayalon and Har'el, Tabor Mes'ha and Margalit Enigma). On 25 Dec 2026 also 157 wines from the wineries' own sites (Golan Heights, Carmel, Barkan, Dalton, Recanati, Castel and Razi'el, Flam, Tishbi), read slowly from their public wine pages and product feeds where robots.txt allows; only the wine's name, series, colour and grape as the site gives them. Gift boxes, magnums, beer, brandy and wine cocktails were left out; Dalton pages behind a browser check were skipped. Also 12 series named in Hebrew Wikipedia's articles on the wineries (Binyamina's The Chosen, HaMoshava, Teva and The Cave; Teperberg Moscato and Efrat; Sasslove; Jerusalem Wineries' Windmill and Premium Shiraz): the series' names only. Also 91 wines of boutique wineries from their own sites' product feeds (Margalit, Seahorse, Tulip and its sister winery Maia, Vitkin, Adir, Sphera), names, colours and grapes only as the sites give them; Gvaot (behind a browser check) and Bazelet HaGolan (no answer) were not read. On 28 Dec 2026 64 more from the remaining boutique wineries' own pages: Tura (Mountain Peak, Mountain Heights, Mountain Vista), Bat Shlomo, Tzora (Judean Hills, Shoresh Blanc, Or), Pelter and its Matar label (from its shop, without gift packs, magnums or imported wines), Château Golan (Geshem, Neve, Ruach, Eliad and its varietals; no vermouth) and Lewinsohn (Garage de Papa Rosé and One Barrel, Whole Clusters). Pelter's robots.txt asks for no AI training: only the names, colours and grapes were taken, as for every site. The Hebrew line names Geshem, Neve, Ruach, Eliad and Whole Clusters are in `src/lib/hebrewNames.ts`, and a colour read in Hebrew (אדום, לבן, ורוד) next to a name now picks that colour's wine of the line. An optional sixth column gives the country (blank: Israel; "-": not on the label). The list had 246 Israeli wines, with five from Carmel. The rows are written by hand: winery (as the list spells it), name, region, colour, and grape only when the name says it; no ratings, vintages or food. Their origin is 4 ("Cépage Israeli list"), credited on the wine page, and `python3 scripts/drop_source.py "Cépage Israeli list"` removes them. Their Hebrew line names (סלקטד, אימפרשן, רחשים…) are in `src/lib/hebrewNames.ts`. Open Food Facts has almost no Israeli wines (19 rows, mostly without names); Israeli supermarket price files, published by law with Hebrew names and barcodes, are the next source (below).

`python3 scripts/add_kosher.py` adds the kosher wines of the OU's guide to kosher-for-Passover products (the Orthodox Union's yearly guide, free at kashrut.com / oupassover.org; its robots.txt allows reading it). `pdftotext -f 92 -l 104 OU_2026_PassoverGuide.pdf ou-wines.txt` takes its "Wines & Liquors" pages, and `python3 scripts/kosher_list.py ou-wines.txt > scripts/kosher_wines.tsv` reads each producer and its wines from them (spirits, juices and flavoured drinks left out), with a colour or grape only when the name says it. On 29 Dec 2026: 3,283 wines of 829 producers in the guide, 3,150 of them new to the list (Israeli, French, Spanish, Italian, Chilean, Californian and others). A producer the list already has keeps the list's spelling and country; the others have no country. Origin 6, credited on the wine page; `python3 scripts/drop_source.py "OU Passover guide"` removes them. Recognition on the 100 catalogue labels and 148 real photos was unchanged (78 and 60 right first); typed kosher labels ("Alta Delta Carmenere Reserve", "Tzuriel Ketoret", "Gush Etzion Dry Chardonnay") went from none to all found first.

Then `python3 scripts/add_kosher.py royal_wines.tsv "Royal Wine catalogue"` adds the wines of Royal Wine Corp., the largest kosher wine importer (Herzog, Kedem, Bartenura and the Israeli, French and Italian wineries it imports). Its robots.txt allows crawling but its wine pages are behind a bot check, so only its public sitemap is read: `python3 scripts/royal_list.py wine-sitemap1.xml wine-sitemap2.xml brand-sitemap.xml > scripts/royal_wines.tsv` turns each wine's address into producer and name (its own brands and the list's producers tell where the producer ends; addresses where it can't be told, gift sets and spirits are left out; its kashrut codes such as "Nm" are dropped). On 29 Dec 2026: 741 wines of 126 producers, 543 new. Origin 7; drop with `python3 scripts/drop_source.py "Royal Wine catalogue"`. Other certifiers' 2026 Passover guides (cRc, COR, Star-K, Kof-K, Scroll K, MK…) only say that wine needs Passover certification and list no wines.

Then `python3 scripts/merge_kosher_twins.py --write` joins the two kosher lists to the rest: a producer the list already has under another spelling ("Celler de Capçanes" / "Capçanes", "Yekev Tura" / "Tura (טורא)") takes the list's spelling, and its country when the kosher list didn't give one (349 wines on 29 Dec 2026); the same wine twice under one producer ("AOC Margaux" / "Margaux", "Rose" / "Rosé", "Petite Sirah Reserve" / "Reserve Petite Sirah") becomes one, keeping the copy with the most facts; line numbers such as Jerusalem's "4990" are kept apart. 121 copies merged, their links moved (`moved`). Recognition on both test sets was unchanged.

`npx tsx scripts/add_supermarket.ts <israeli-supermarket-prices>/data` adds the wines in the chains' price files: every product whose Hebrew name says wine (a grape, "יין"), across all the daily files there, by barcode. Each is its own wine, named as the chain writes it, with the winery, grapes and colour in Latin letters where the name says them ("Binyamina Cabernet Sauvignon (שבא קברנה סוביניון אדום יבש בנימינה)"). They are not linked to wines already in the list: by name alone that went wrong too often ("Sheba" taken for "Yogev", a Hebrew Cabernet-Syrah for a Greek one). Products with no name beyond colour and size ("יין לבן 750 מל") and barcodes already in the list are left out. Origin 5, credited on the wine page; `python3 scripts/drop_source.py "Israeli supermarkets"` removes them with their barcodes. The chains' online stores sell a few hundred wines, so this covers supermarket wines, not wine shops. Recognition on the 148 real photos and 100 catalogue labels is unchanged. On 31 Dec 2026 `--more <data> scripts/data/branch_wines.csv.gz` added the 903 wines sold in the chains' branches but not yet in the list (mostly Tiv Taam's imports: Georgian, Italian, Spanish, South African), then `clean_list.py` merged 9 copies of X-Wines wines and `israeli_producers.py` gave 5 a producer. Both now skip a name whose Hebrew holds words the Latin reading didn't explain ("גמלא סובניון בלנק" read only as "Gamla" was taken for Gamla Brut; "ירדן סירה אלוני הבשן" is the single vineyard, not the plain Yarden Syrah), and a series is credited to an Israeli winery only for an Israeli barcode (Codorníu's "Clasico" is not Flam's Classico). Recognition on the 100 catalogue labels was unchanged. The same day `israeli_producers.py` learned 30 more producers' Hebrew names (Mony, Tura, Adir, Trapiche, Salentein/Portillo, Sartori, Codorníu, Joseph Drouhin, Citra, Schuchmann, Askaneli, Nederburg, Cloudy Bay…, in `BRANDS`): 146 wines got their producer and, for imports, the producer's country, and 11 copies were merged (a line name or number on the other wine, "Imperial" or "1791", now keeps them apart). The weekly *Refresh supermarket prices* job adds wines new in the branches the same way (`--more`, then `israeli_producers.py --write` and `clean_list.py --write`), at most 300 a week: more means something changed, so nothing is added until a person looks. Vermouth is never added, so removed ones don't come back. Nor are Kiddush cups, glasses, wine fridges or grape juice (תירוש): 14 such items were taken out of the list. A Hebrew search with a word the app doesn't know ("שבא קברנה") puts wines whose Hebrew name holds every word first.

## Bottle reminders (optional, free)

A phone notification when a bottle in your cellar should be opened, even with the app closed. Each phone
turns it on itself (Home, "Time to open" → *Remind me on this phone*, or Settings → *Bottle reminders*).
On iPhone it works in the app added to the Home Screen (iOS 16.4 or later). Until the two steps below are
done, the app doesn't offer it.

One-time setup in the Supabase dashboard, about 5 minutes, free:

1. **SQL Editor**: paste all of [`supabase/push.sql`](supabase/push.sql) and choose **Run**.
2. **Edge Functions → Deploy a new function → Via editor**: name it `bottle-reminders`, replace the
   example code with all of [`supabase/functions/bottle-reminders/index.ts`](supabase/functions/bottle-reminders/index.ts),
   and deploy. Then, in the function's **Details** (or settings), turn JWT verification off (*Enforce JWT verification* or *Verify JWT*) (the daily
   run calls it with the publishable key, which isn't a JWT).

No secrets to copy: the function makes its own signing keys on its first run and keeps them in the
database, where only it can read them. `.github/workflows/bottle-reminders.yml` asks it to send once a day
(16:17 UTC); run it by hand from the Actions tab to try it.

How it works: the app works out a date for each bottle you keep, 10 January of the last year of its best
years, or when a "Later" ends (`src/lib/push.ts`). It stores those dates and the wine names with the
phone's push address (`push_subs`, closed to everyone but the function). The function sends what is due,
one notification a day at most, each bottle once, and forgets phones that turned notifications off.

## Feedback from friends

The **Feedback** tab on the screen's edge (and *More → Feedback*) sends a few words, the screen it came from, the language, the app's build date and the screen size. No wines or photos. It needs the `feedback` table from `supabase/community.sql`; until that has been run, messages wait on the phone and go out with a later sync. Read them in the Supabase dashboard: Table Editor → `feedback`. Nobody can read them through the app.

## Testing with real bottles

The numbers above come from catalogue photos. To see how it does in real life:

1. For a week, scan every bottle you meet, at home and in shops. Pick the right wine, or *None of these* when it isn't listed.
2. Open ⚙ Settings → *For testing* → **Scan log** and choose *Save the scan log as a file* (CSV). Each scan keeps the words read, the top suggestion, which wine you chose and where it was in the list, and how long it took. Photos are not included.
3. Run `python3 scripts/scan_review.py cepage-scans-*.csv` (from `app/`). It also takes the shared scan logs exported from the Supabase dashboard (Table Editor → `scan_reports` → Export to CSV), which hold the scans of friends who chose to share them. The report shows how often the first suggestion was right, the misses with the words read (and the words that keep turning up in them: a missing producer), right wines that ranked low, empty or dark photos, and slow scans. `tests/fixtures/scan-log-sample.csv` is a small made-up example.

## Not done yet

- **Real-world recognition:** measured only on catalogue photos so far. See *Testing with real bottles*.
- **Israeli wines:** the list has about 1,000 (690 marked Israel, plus supermarket wines whose country the chain didn't give), from about 85 named wineries; most supermarket wines have no winery in Latin letters. Open Food Facts adds almost none. Missing ones go in as private wines, which reach friends through the shared list.
- **More wines:** LWIN (Liv-ex, about 200,000 wines) is a free download after registering; not added yet.
- **Claude reading:** built but off, and not measured on real photos.
- **Two-phone sync test:** `tests/sync-e2e.cjs` (now with a currency step) needs Docker and a local Supabase.

### Simpler screens (28 Dec 2026)

Three tabs with icons: **Home** (one big Scan button, Wine list and Dinner shortcuts, your last three
wines), **My wines** (cellar, tasted, want to try) and **Me** (taste profile, quiz, map, settings). The
wine page leads with your answer, your cellar and your tastings; serving, about the wine, similar wines
and share/buy/remove are folded one line each. Every wine page has a Home button, and the app is
portrait only.

### Taste quiz (28 Dec 2026)

`#/quiz` (Home for new users until they've rated 3 wines, Taste profile, More). Five everyday questions
(coffee, fruit, chocolate, a smell, what you usually drink) give a starting profile (`src/lib/quiz.ts`),
scored against 16 classic grapes into starting stars. Those join your ratings in "your style %"
(`lib/match.ts`) at a lower weight that drops as you rate more (0.7 under 3 ratings, 0.4 under 10, 0.15
under 25, then none), and are never quoted as yours: the reason reads "From your taste quiz". The result
screen says what you'll probably like and which grapes to try. Answers stay on the phone.

### Food and wine (28 Dec 2026)

`#/pair` (Home: "What to open with dinner?", and More). Type the dish (English, Hebrew, Spanish or French)
or tap one; `src/lib/pairing.ts` reads it into dish kinds (24: grilled red meat, lamb, shawarma, spicy
food, tomato, sushi, cheeses, desserts…; "lamb curry" is two) and rates each bottle in your cellar by
common pairing rules per grape: best and good grapes, styles, and grapes that clash (tannic reds with fish
or spicy food). A wine whose grape isn't a match gets "Would do" at most, unless the style is the point
(bubbles with fried food, sweet with dessert). Shown: your best bottles with serving temperature, why, and
grapes to look for if buying (those that suit every part of the dish first). All on the phone.

### Taste levels (28 Dec 2026)

`src/lib/levels.ts`, shown on the Taste profile (`LevelCard`) and in one line after saving a tasting
(`LevelLine`). Levels are earned by tasting, not by adding wines, and ask for experience rather than a count:

| Level | Different wines | Grapes | Countries | Styles | Tastings with 2+ aromas | Months with tastings |
|---|---|---|---|---|---|---|
| 1 First sips | 1 | | | | | |
| 2 Taster | 3 | | | | | |
| 3 Explorer | 10 | 5 | 3 | 2 | | 2 |
| 4 Connoisseur | 25 | 10 | 5 | 3 | 10 | 4 |
| 5 Seasoned palate | 60 | 20 | 10 | 5 | 30 | 9 |

The same wine again doesn't count, and the months make a level impossible in one evening. Level 2 is
where "your style %" starts working (it needs 3 rated wines). The card shows what's missing for the next
level and a concrete next step (a classic grape, country or style not tasted yet). Nothing is shared.

### Drink-window alerts (28 Dec 2026)

- `src/lib/drinkWindow.ts`: the usual best years of a bottle from its style, grapes, region, name
  (Reserve, Grand Cru, Vintage Port…) and vintage, e.g. Sauvignon Blanc 0-3 years, Cabernet 3-12,
  Barolo 6-20, vintage port 10-40. Always shown as an estimate; years you set yourself come first.
  No estimate for non-vintage wines.
- Home shows **Time to open** (`src/components/DueCard.tsx`) for bottles you own that are past their
  window or in its last year, with "Remind me next month" (kept on the phone). The wine page shows the
  usual years; cellar lists show "usually by {year}".
- The count goes on the app icon (Badging API) where the phone supports it. On iPhone that needs the
  notification permission, asked only from a button on the card in the installed app. Alerts appear when
  the app is opened; sending them while it is closed would need a push server, which the app doesn't have.

### Wine lists and "your style" (28 Dec 2026)

- **Scan a wine list** (`#/list`, from Home and More): photograph a restaurant's list. The phone reads it
  line by line (`readListLines` in `src/lib/ocr.ts`: the label reader for English, the Hebrew reader too for
  Hebrew lists), `src/lib/wineList.ts` turns lines into rows (joins words at one height, removes prices, dots
  and headings, splits glued words, tries a wine written on two lines as one) and each row is looked up.
  Shown: the wines you've tasted with your stars, then the rest by how well they fit you; lines not matched
  can be searched by hand. Nothing is saved. Test picture: `tests/fixtures/wine-list.jpg` (drawn from
  `wine-list.html`).
- **Your style %** (`src/lib/match.ts`): a guess of how much you'll like a wine, from your own ratings of
  wines like it (same colour, grapes, region, country), pulled toward your usual rating when few are alike.
  Needs 3 rated wines and at least one similar one. On the wine page ("Will you like it?") for wines you
  haven't tasted, and on scanned wine lists, always with its reason ("You gave Cabernet Sauvignon ★ 4.3").

### New screens (28 Dec 2026)

- **Tab bar**: Home · My wines · (camera) · Tastings · More. The round camera in the middle opens the scanner from every tab.
- **Home** (`src/screens/Start.tsx`): a big "Scan a bottle" card; "In your cellar", a shelf of up to 4 bottles with their counts and the bottle to open next with its serving temperature; "Recently tasted", the last 3 tastings with date, who and where, and stars. A wine a friend shared shows as a note until you save or dismiss it (`src/lib/sharedInbox.ts`, 14 days, this device only). The rating glass moved to `#/glass`, linked from home.
- **My wines** (`src/screens/Home.tsx`): three tabs kept apart: **Cellar** (bottles you have; "not rated yet" until you taste one; bottles never give stars), **Tasted** (your stars), **Want** (saved to try). `#/wines?tab=cellar|tasted|want` opens one; the choice is remembered. Colour filters, the three views and sort stay; the list view is the default for new users.
- **Wine page**: two boxes at the top, "Your cellar: n bottles" and "Your rating" (★ or "Not tasted yet"); the main button is "Taste & rate".
- **Shared wine** (`#/shared?w=…`): a green header with who recommends it (their initial, name, stars and note), then "You haven't tasted or saved this wine. Nothing is added until you choose below." and three choices: Save to Want to try, I have a bottle, I'm drinking it. The share sheet now asks for "Your name, so your friend knows who it's from".
- **Scan**: a sure match shows a green card with a bar filling while it opens, an "Open now" button, and "Not this one".
- **Tasting hints** (`src/lib/expected.ts`): above question 2, "What to expect" says how this wine usually feels and tastes, from its grape and where it grew (warm places such as Chile, Australia or California give riper, fuller wines than cool ones such as Burgundy, the Loire or New Zealand; Chablis is crisp, the rest of Burgundy's Chardonnay creamy and oaked; Rioja oaky), and 3 aromas to look for. The usual answer in "How did it feel?" and "What came through most?" is marked "Typical" but never picked: what you taste is what is saved.
- **When we don't know a wine** (28 Dec 2026): a scan that reads nothing that fits, or a search with no result, no longer leads with low-scoring guesses. It says "We don't know this wine yet" and asks for help adding it; the guesses stay behind "Show our best guesses anyway".
- **Adding a wine** (`src/screens/PrivateWine.tsx`), step by step: 1 the name (and producer; only close matches already in the list are offered, score 70 and up), 2 the colour, 3 the grapes, offered as one-tap choices for that colour (`src/lib/grapeChoices.ts`: the list's most common grapes for each colour plus Israel's), any other grape typed with suggestions, 4 where it's from, 5 label photo and vintage. From step 2 on, "What we can tell you so far" shows the serving temperature, the usual style, aromas and dishes, worked out as for a wine in the list.
- **Help Cépage grow** (`src/lib/suggestWine.ts`): a checkbox, off by default (the person chooses), sends the new wine's details (name, producer, colour, country, region, grapes; no notes, photos, ratings or who sent it) through the feedback table, prefixed "New wine:". It waits on the phone while offline. Saved without it, the "Wine saved" banner asks once for that wine: "Thanks! Want to help others find this wine too? Send its details".
