# Testing

## Automated
```bash
node tests/unit.mjs
```
FSRS scheduling, Ge'ez spelling folding, sync merge, ISO week.

```bash
npm i -D axe-core && node tests/smoke.mjs
```
Loads every page in light and dark mode in Chromium (Playwright), checks for script errors and runs axe (WCAG A/AA).
Also checks the Zema player and the calendar → misbak link. Runs on GitHub Actions (`.github/workflows/tests.yml`).

## Database
Run each `supabase/update-*.sql` twice on a local Postgres 16 with Supabase-like roles, then run permission tests as
admin, verified priest, unverified priest, adult and minor (see PROGRESS.md for the latest results).

## Manual checks before a release
- Real iPhone (Safari and Home Screen app) and an Android phone: feed swipe, first tap to play, sound, Learn & Practise,
  recording with and without headphones, Ear check sound with silent mode on and off.
- Offline: open the app once online, then in flight mode: Learn, Library (opened books), Zema tone tools.

## Validation of the chant feedback (not yet done)
Goal: find out whether the app's estimate agrees with teachers before calling it accurate.
1. Recruit at least 3 teachers and 20 singers (beginner to advanced, male and female). Written consent for each recording,
   stating the use (research on the app's feedback only) and that it is deleted on request.
2. Each singer records the same 5 lines from Known zemas, on two different phones, once quiet and once with background noise.
3. Teachers rate each take 1–5 (melody, rhythm, completion, overall) without seeing the app's estimate (table `zema_ratings`).
4. Compare: rank correlation (Spearman) between teacher overall and app estimate; agreement between teachers first (if teachers
   disagree with each other, the app can't be expected to agree with them); repeatability (same singer, same line, two takes);
   sensitivity tests: the same take shifted in pitch (should not change the estimate), slowed 10% (small change), with one
   wrong phrase (should drop for that quarter).
5. Publish the numbers in this file, including where it fails. Until then the app keeps the "estimate" label.


## Overlay checks (added 3 December 2026)
`tests/smoke.mjs` also opens the placement test, the feed's More sheet, Playlists and a creator page, and runs axe (WCAG A/AA) inside each, in light and dark.
