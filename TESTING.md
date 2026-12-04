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

## Singing score evaluation (scripts/zeval)
- Runs the app's own score on ~100 real chant lines from ethiopianorthodox.org with simulated takes (other keys, slower,
  faster, noisy phone audio, half sung 2 semitones off, wrong melody, reversed, one note). Audio stays in a local scratch
  folder and is never committed. See `scripts/zeval/README.md` for how to run it and the results table.
- v69 (melody match): correct takes 82–88 on average, half-wrong 61, wrong 34–37; AUC 0.997 (v68: 0.985, correct takes 62–72).
- End-to-end in Chromium (real recording plays, the fake microphone sings a file back, auto-stop): the same line 3
  semitones higher and 10 % slower scored 92–93; a different chant 31–33. Auto-stop fired 1.4 s after the singing ended.
- Not yet compared with priests' ratings: that is the validation study below.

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
