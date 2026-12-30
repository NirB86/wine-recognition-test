# AI reader test: Claude Haiku 5.5 on the 280 test photos (30 Dec 2026)

Run: GitHub Actions → AI reader test, run 52811684969 (`.github/workflows/reader-test.yml`,
`scripts/reader_test.ts`). Claude read every photo through the app's own server code
(`src/server/claude.ts`); each reading was matched in the wine list as the app does.

Right wine first, counting the same wine listed under another entry (in brackets: in the top 5).

| Photos | Phone alone | Claude alone | App: phone, then Claude when unsure | Claude asked |
| --- | --- | --- | --- | --- |
| clear (100) | 83 (90) | 97 (99) | 98 (99) | 68 |
| real (148) | 80 (95) | 91 (104) | 94 (106) | 119 |
| hebrew (32) | 32 (32) | 32 (32) | 32 (32) | 25 |

- **Real bottle photos: 80 → 94 found first (+14).** The rule agreed beforehand was +10, so the
  AI reader is switched on.
- The phone first, then Claude when unsure, beats Claude alone, and asks Claude on 212 of 280 photos
  (3 in 4).
- Errors: none. Photos read: 280 of 280.
- **Cost: $0.080 for the 280 reads** (539,043 input and 52,516 output tokens), about **0.03 cents a
  read**. At 3 reads in 4 scans: about 0.02 cents a scan, or $0.20 for 1,000 scans.
- The real photos' answers are noisy (store brands, non-wine products, duplicates), so the true share
  on readable labels is higher than 94 of 148.
