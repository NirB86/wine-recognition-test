# Did recognition drop? (24 Dec 2026)

**No.** The 52 right-first on 23 Dec (12:37) was a lucky run; the app is where it was.

**How it was checked.** The app as built at that run (22b9d13, before the Wine Enthusiast and Open Food
Facts wines) and today's app, each run in the browser on the 100 test label photos, in the same session:

| Build | Right first | In the top 5 |
|---|---|---|
| 22b9d13 (23 Dec, 101k wines) | 46 | 57 |
| Today (161k wines, generic words weigh less, winery spellings merged) | 46 | 60 |

**Why the 52.** The phone reader (Tesseract) gives the same words for a photo every time within a session,
but different words between sessions: the 23 Dec 12:37 run and today's run of the *same* build read 70 of
100 photos differently, and 22 Dec's reads match today's on 5 of 25. Runs on 22 Dec scored 44–46. One run
is a sample; compare builds only within the same session.

**What changed label by label** (old build → today), with identical words read for 97 of 100:
- Better: 5 wines that were not in the top 5 now are (3rd–5th), 3 move from 2nd/3rd to 1st.
- Worse: 3 fall from 1st (Bulas White Reserve: "reserve" now weighs less; Moonlight & Roses; Demessey
  Meursault), 1 from 4th to out (Domaine Drouhin Lauréne: a new Wine Enthusiast Drouhin entry above it).

**Next.** The 100 photos are tidy front labels; misses on real bottles (shared scan logs,
scripts/scan_review.py) are the better guide to what to fix.
