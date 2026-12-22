# Vendange: review of issues and gaps (22 Dec 2026)

Written after testing the app on an iPhone, inside the Claude app's preview.

## Fixed in this round

| Problem seen | Cause | Fix |
|---|---|---|
| Map showed only a dot | The map pictures came from OpenStreetMap's servers, which the preview blocks (and which never work offline) | The map is drawn from country outlines bundled with the app. Countries you have wines from are shaded. |
| "+ Vintage" said "This artifact asked you a question that can't be shown here" | It used the browser's pop-up question, which the preview refuses | A year picker opens on the page. "Delete tasting?" was changed the same way. |
| The tasting form asked about tannin for a Sancerre | One form for every wine | The questions follow the wine's colour, after the WSET method: no tannin for whites and rosés, bubbles for sparkling wine, and WSET colour words (lemon, gold, ruby, salmon…). Aromas typical of the grape come first, for about 30 common grapes. |
| The keyboard pushed the page up and hid the top | iPhones scroll the whole page to reach a field at the bottom of the screen | Tapping search opens a search view with the field at the top. The tab bar hides while searching. |
| No way to delete a wine | Missing | "Remove from my cellar" at the bottom of the wine's page, with a confirmation. It takes the tastings and photos too, and also removes them from your account if you're signed in. |
| No bottle picture unless you scan | No source for one | If Wikipedia has an article about the winery with a picture, the wine's page offers it as the label; you tap "Use it" or "Not this one". |

## Still open, most important first

1. **The app isn't public yet.** The repository is private and GitHub Pages is off, so the only way to use it is the preview inside Claude. The preview blocks other websites, so there:
   - Wikipedia stories don't load.
   - The Wikipedia picture offer doesn't appear.
   - Regions are placed at the middle of their country.
   - You add photos through a file picker, which can open the camera, rather than a direct camera view.
2. **Label reading on the public site needs an Anthropic API key** saved in Supabase (Edge Functions → Secrets). Without it, the app falls back to reading on the phone, which got the right wine first only 42 times in 100.
3. **Bottle pictures.** I found no open source that has photos of most wines:
   - Open Food Facts now limits its search to signed-in accounts, and its wine photos are mostly French supermarket bottles.
   - Wikimedia Commons has pictures of estates, not bottles.
   - Vivino and wine shops don't allow their photos to be reused.

   Scanning the label is still the reliable way, and the scan photo becomes the wine's label on its own.
4. **X-Wines facts can be wrong or dated.** For example, it calls this Sancerre "full-bodied". The list has about 100,000 wines, and newer releases are missing; you can add those as private wines.
5. ~~**Moving a tasting to another wine.**~~ Done. Open the tasting and tap "Wrong wine? Move this tasting".
6. ~~**Private wines can't be edited.**~~ Done: "Edit details" on a private wine's page.
7. **Removed photos stay in Supabase storage.** They're deleted from the phone and from the synced list, but the image files stay in the storage bucket. This is harmless and small, and can be cleaned up later.
8. **There's no undo** after removing a wine or a tasting. The confirmation is the only safeguard.
9. **Backups:** without an account, everything lives on this one phone. Export is manual; a monthly reminder to export, or to sign in, would help.
10. **Account housekeeping:**
    - Turn off sign-ups in Supabase once your account exists.
    - Revoke the Supabase access token (it starts with sbp_) that was pasted in chat.
11. **First load is heavy:** the wine list, plus the world map (about 240 KB compressed, loaded only when you open the map). After that it's cached for offline use.
12. **Not yet checked on a real iPhone:** the keyboard fix and the camera were tested in a phone-sized Chrome window, not on an iPhone.
13. **A large cellar:** the wall has filters but no sort or grouping (by country or vintage). It may need them past about 100 bottles.

## Round 2 (after the walk-through review)

Decisions: **My cellar is both** a tasting journal and a stock list. **Stars carry WSET quality words**: 1 Poor, 2 Acceptable, 3 Good, 4 Very good, 5 Outstanding. A wine's score is the average of its tastings.

Done:
- **Bottles in stock** per vintage, set with − / + on the wine's page, along with price, shop, a drinking window ("Ready to drink" / "Wait until…") and who recommended it. The wall shows ×N on the label and has an **In stock** filter. A new tasting offers "Opened a bottle from my cellar", which takes one off the count.
- **Merge with another wine**, for duplicates. Tastings, bottles, notes and the label photo move to the wine you keep.
- **Wall sorting**: newest, best rated, country, vintage or name.
- **Sync status** under the counts: "Backed up to your account", or "Only on this phone: sign in to back up".
- **First-run steps** on an empty cellar.
- **Result screen**: a shorter picture; grape, style and alcohol up front; a note when you own bottles; ‹ for Back; clearer button names ("Wine page").
- **Tasting form**: a quick note (stars, aromas, notes, photos), with **More detail** (WSET appearance, intensity, palate, finish) and **The moment** folded away. The option buttons are bigger, and only the first 10 aromas show until you ask for more.
- **Notes screen**: one **Filter** button opens a panel; filters you've chosen show as removable chips.
- **Settings**: Account first, then Your data, then **Text size** (Normal / Large / Larger), with Label reading under Advanced.
- **Taste profile** (from Notes): styles, grapes, countries, regions, aromas, your best wines.
- **Share a tasting as a picture** (from an existing tasting).
- Lists use drawn labels instead of identical region pictures. The country name is no longer repeated. Wikipedia lookups give up after 5 seconds.
