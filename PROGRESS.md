# Progress

Last updated: 3 December 2026 · `v2` merged into `main` (live).

Standing instruction from the owner (3 December 2026): merge and deploy finished, tested work without asking. Still ask before destructive actions, paid services, or credentials.

## Completed in v2 (live since 3 December 2026)
- Five-tab navigation: Home (feed), Zema, Create, Learn, Me. Old pages are reachable from Learn and Me; old links (`#learn`, `#lib`, …) still work.
- Feed: Following tab; More sheet (other categories, search, saved, history, settings, add video); ⋯ menu for everyone
  (Learn & Practise, Follow, Not interested, Report, Why am I seeing this?); ranking settings; low-data mode;
  hide categories; reset recommendations; keyboard control; two-row info bar so actions don't overflow.
- Learn & Practise video studio (`js/vpractice.js`).
- Personal Zema coach on the Zema page (`js/coach.js`).
- `supabase/update-13-feed-practice.sql`: video→lesson links, lesson requests, video reports, teacher ratings.
- Project documents (this file and the six others).

## Completed earlier (live on main)
Safety rules for minors and contact requests, reports, FSRS review, Today plan, chant player tools, synced chant
texts, Practice Studio, class codes, word lookup, all-books search, review notices, iPhone tone playback fix.

## Added 3 December 2026 (after v2)
- Test from memory in Known zemas (`js/zema-known.js`), saved in `geez-known-exams` (synced).
- Blind priest ratings on received voice messages; optional sharing of the app's estimate; admin agreement screen (`js/validate.js`).
- `supabase/update-14-validation.sql` (tested locally: students attach estimates only to their own messages; priests rate only takes sent to them and can't read estimates; admin reads both).
- Unit tests for the agreement statistics (13 checks).
- Teacher-set tests (`js/social.js`, `supabase/update-15-exams.sql`): practice or independent, 1/2/3/unlimited tries, optional hard deadline, marking criteria 1–5 and a Passed / Practise more decision. Independent tests hide the priest's recording until tries are used and hide the app estimate until sending. Database rules tested locally (tries limit, late block, no deleting test tries). Screens tested in Playwright with stub data. Update-15 run by the user on 3 December.
- Waveform for kept takes (`js/wave.js`): drag to mark a part, tap to play from a point, repeat, 0.5–1× speed, keyboard arrows, keep the part as a new WAV take (made on the phone). Known zemas: drag across the melody line to mark the A–B part. Tested in Playwright (drag, keys, loop, keep); the Known zemas drag is not yet tested against a real recording because the test browser can't reach ethiopianorthodox.org.
- Playlists in the feed (`js/home.js`, key `geez-playlists`, synced): ⋯ More → Add to playlist; More ▾ → Playlists to play, rename, reorder, remove, delete (two taps). Playing one shows only its videos in your order. Deletions sync as markers so they don't come back. Tested in Playwright.
- Shared playlists (`supabase/update-16-playlists.sql`): a priest shares a playlist with their classes or students, with a note; students see it under Playlists → From your priest. Database rules tested locally (only own students/classes; students can't edit; strangers see nothing). Screens tested with stub data. Needs update-16 run in Supabase.
- Ge'ez placement test (`js/placement.js`): binary search over the 18 units, 4 course words per unit tried, pass = 3/4; suggests a start unit and can mark earlier units complete. Uses only course vocabulary. Unit tests check that a learner who knows units 1..k is placed at k for every k, in at most 5 rounds. Pass mark not validated with a teacher.
- Recording check (`js/zema.js` quality()): every live recording is checked for clipping (≥99% full scale in >2% of frames), low level, room noise (<12 dB between singing and pauses, measured only on frames without pitched voice) and little pitched voice. Shows a notice and marks the Known zemas estimate as less reliable. 5 unit tests. Thresholds are common rules of thumb, not tuned on real users.
- Continue watching (`js/home.js`, key `geez-vpos`, synced, 50 most recent): feed videos over 1 minute resume where you stopped; ⋯ More → Start over; More ▾ → Continue watching. Menu, list and Start over tested; saving the position needs real YouTube and is untested here.
- Words for chant videos (`js/vpractice.js`): priests type the words (optional English after |), give a source, and tap as each line starts while the video plays; nudge ±0.25 s; save draft or (verified priest/admin) publish. Learners see the line being sung highlighted and tap a line to loop it. Stored in zema_texts with key yt:<id> (no new SQL). Tested with a stand-in player.
- Lesson phrases (`js/social.js`, `supabase/update-17-lesson-phrases.sql`): on a lesson, the priest opens the waveform, drags across a phrase, adds a note and saves; students tap 🔁 to loop each phrase and 🎙 Sing to record one phrase and compare it with just that part of the priest's recording (practice only, not sent). Hidden during independent tests. SQL tested locally (priest edits; student can read, not change). Screens tested with stub data. Needs update-17 run.
- Creator pages (`js/home.js`): tap a channel or member name on a video to see all their approved videos, Follow, Play all, and Open on YouTube. Says plainly that YouTube channels' credentials are not checked.
- Featured videos (`js/home.js`): the admin taps ⋯ More on a video → feature for 1, 3 or 7 days. It shows first in For you, with a ⭐ Featured label, until each person has seen it. Stored in the admin-only config document (no new SQL).
- Coach plan includes the soonest-due untried lesson from your priest (10 minutes or more), opening it directly.
- Lesson phrase progress: each student's best estimate per phrase is kept (`geez-lphr`, synced) and shown on the phrase; the coach suggests the weakest or unsung phrases (skipping independent tests).
- A sent try carries the student's phrase practice record (best and count per phrase); the priest sees it on the try.
- Featured videos can start on a chosen date.
- Offline lessons (`js/offline.js`, IndexedDB `geez-offline`): on a lesson, ⬇ Save keeps the recording, words and phrases on the phone. Zema → Saved lessons opens them with no internet: waveform, loop phrases, sing a phrase or the whole lesson and compare, keep the take in My takes to send later. Independent tests are not played offline. Tested in Chromium offline mode after a reload (service worker serves the app).
- Priest CSV export (Teaching → Progress → Download): one row per student × lesson with tries, dates, app match, decision, marks, stars, phrase practice, waiting feedback. Made on the phone; formula-injection safe.
- `supabase/update-18-texts-guard.sql`: only verified priests or the admin can edit published chant words (tested locally).
- `FOR_YOU.md`: what needs the owner (SQL to run, phone checks).
- Account deletion made complete (`js/backend.js`): removes the user's files from all three storage buckets (before: audio only), then the account, then clears this app's data on the phone (local settings and the takes, saved-lesson and chant-cache stores). It used to clear all site storage, which on a shared GitHub Pages origin could wipe other sites' data; it now clears only `geez*` keys. Also offered to signed-in people who haven't joined a group.
- Practice videos (`js/vmsg.js`, `supabase/update-19-video-messages.sql`): in a one-to-one chat between a priest and their own student (teaching link or class), 🎬 records up to 90 s at about 7 MB a minute (front or back camera), or sends a video under 50 MB from the phone. The priest watches it at 0.25–1×, steps frame by frame, mirrors it, loops an A–B part, and sends a comment tied to a moment; the comment shows a 🎬 time chip that opens the video there. Videos load only when tapped. Unsending removes the file. The database refuses videos in class chats and between anyone else (tested locally: student↔priest allowed both ways; class chat, stranger and admin-without-link refused; other message kinds unchanged; run twice). Screens tested in Chromium with the fake camera and a stub database. Not tested on a real phone or in Safari. Needs update-19.
- Release check: a crawler tapped every button in every section at phone width; no script errors, and every button flagged as doing nothing was checked by hand and works (the flags came from timing and remembered sub-pages).
- Pictures that fail to load (no signal) are hidden instead of showing a broken-image icon.
- About, privacy & help (`js/about.js`, Me tab): what is stored, who sees it, every outside service the app contacts (checked against the code), how to delete, layout help, how far to trust the singing estimate, offline use, common problems. Accessibility-checked in the smoke test. Contact email to be added by the owner (`config.js` → contact).
- Install the app (Me): one tap on Android/desktop (browser's install prompt), step-by-step sheet on iPhone; hidden once installed. Tested in Chromium (simulated prompt) and with an iPhone profile.
- Words to sing in Known zemas: 425 of 756 Misbak recordings now show their words, taken from the app's Ge'ez Psalter by matching each title's opening words (`scripts/build-misbak-words.py` → `data/zema/misbak-words.json`, 143 KB, loaded only for Misbak). It tolerates spelling variants; where the opening words occur in more than one place, nothing is shown. Lines run from the opening words to the end of the third line. A unit test checks that every line is copied from the stated psalm. The other 331 have no opening words in their title (221) or no confident match. Priests' reviewed words still take priority, and the editor now starts from the Psalter text. Kidan, Se'atat, Holy Week and Aquaquam have no source text in the app, so they still need a priest to type the words.
- Words shown large in the "Sing line" card, including while recording; a line is highlighted only when it can be tied to the recording's line.
- 🎧 Sing along: the line plays while you sing. Asks once about headphones: with them, it records and scores; without, it only plays (a phone microphone would hear the recording and give a false score).
- Sing screen (`js/singalong.js`): full-screen words that move with the chant. Listen → your turn (default): the priest's line plays and its words light up, then the same words light up at the same pace while the student sings, with a short estimate; then the next line. Also Sing along, 1/0.75/0.5×, repeat, previous/next, tap a line to jump. Line timings come from the priest; inside a line the highlight moves evenly by syllable (stated on screen). Where words were spread automatically, it says "timing approximate".
- Priests time a lesson's words (⏱ Time the words on the lesson): type one sung line per row, play the recording, tap as each line starts, check each line, save. Stored as the lesson's phrases (no new SQL).
- Entry points: 🎤 Sing with your priest card at the top of the Zema tab (lessons with timed words, plus Today's Misbak, which opens the Sing screen directly when words exist); 🎤 Sing line by line on lessons; 🎤 Sing it on Known zemas. Tested in Chromium with a generated recording and the fake microphone; not yet on a phone.
- Fixed: a failed push notification after a message was saved could make the app report it as not sent. Server function tested locally for a student, a priest and an admin; screen tested with a stub client, including a failed delete. No new SQL.
- Saved lessons: 🎤 Sing line by line works with no internet (the copy on the phone is used for playback and scoring; scores stay on the phone and are shared with the priest only when online and sharing is on). A lesson that is saved also opens from its saved copy when online, so it isn't downloaded again. "Lines to work on" reopens saved lessons offline. Tested in Chromium with the network switched off: synthetic lesson, fake-microphone take 3 semitones lower scored 98 %; no errors. Not tested on a phone.
- Sing results: ▶ Me plays your take of the line (from where your voice starts); ⇄ Compare plays the priest's line, then yours. The take stays in the phone's memory and is dropped at the next take or when the screen closes; nothing is uploaded. Tested in Chromium with a fake microphone (playback order and start point checked); not on a phone.
- iPhone recording fix (v74), after the owner reported on the iPhone Home Screen app that the mic never started, it said it didn't hear them, scores were wrong and buttons did nothing. Likely cause: the recorder's pitch meter ran on the shared playback audio context, which iPhones stall when the mic switches on (its clock stops, it hears only silence, and the recording never ends by itself). Fix: the meter gets its own context made after the mic is granted; time comes from the page clock; if the meter still hears nothing for 1.5 s, recording continues and the pitch line is read from the recorded file afterwards (the Sing screen then asks you to tap Done). Decoding uses an offline context with a 15 s limit, so scoring can't hang. A refused mic no longer blocks later tries; the Sing screen shows the actual error with the iPhone settings path. iPhone ignores seeking before audio loads; the Sing screen now seeks again once it has. New 🎤 Mic check on the Zema tab: a 4-second test that lists what works and gives a copyable technical report. Tested in Chromium normally and with the meter forced silent (simulating the iPhone fault): Mic check, Sing with a saved lesson (98 %), Today's Misbak Start, and Known-zema record all produce scores; no errors. Not tested on an iPhone: needs the owner's Mic check report.

- Fixed (v75), found by the owner's iPhone Mic check ("Can't find variable: el"): the "Recording check" notice crashed because a code comment swallowed part of its line, so any recording with a quality issue (too quiet, noisy, clipped) never finished, outside the Sing screen. Present since that notice was added; desktop tests used clean recordings and never reached it. The recorder now always finishes even if something after it fails. Checked all Zema files for other undefined names with ESLint no-undef: none. Re-tested in Chromium with a very quiet fake microphone: Mic check finishes and shows "Very quiet"; the notice appears without errors.

- iPhone Mic check report (owner, iPhone, iOS 18.7, Home Screen app): mic, live meter, recording (audio/mp4 AAC) and decoding all work; singing level 0.015 of full scale, close to the pitch detector's fixed silence gate (0.008). v76: the gate now follows each recording's own level (a tenth of its loud frames, between 0.002 and 0.008; the live meter uses its recent peak); YIN's periodicity test still rejects noise. "Very quiet" warning lowered from 0.01 to 0.005. Chromium test: a take sung at level 0.005 (ignored before) scored 100 %; a noise-only take still gets "I didn't hear you sing". Recordings at normal level keep the old gate, so the evaluation bench results are unchanged for them (not re-run: the bench audio was deleted after use).

- Score out of 100 on every result (v77, owner request): a large number with a word (≥85 Very close, ≥70 Good, ≥50 Partly there, below Far from it) and the previous best, at the top of "What the app heard" in Practise on this phone (priest/student), Known zemas, lessons and saved lessons. The Sing screen keeps its score in the banner (no duplicate). Same number as before (overall: 75 % melody, 25 % rhythm); still an estimate.

- Mezmur section (v78, owner request), separate from Zema: a Zema | Mezmur switch at the top of the Zema tab (remembered), own heading, gold colour, own streak/last score and "Lines to work on"; Mezmur no longer appears in Zema's chant lists. Mezmur ▶ Start: one song a day from the album for the church season (Lent to Pentecost: album 1; Meskerem to Hidar 12: album 2; Hidar 13 to Tahsas: Christmas album 3; Tir: Epiphany album 4; otherwise all albums in rotation), then the same Sing screen (hear, sing back, score out of 100). 68 songs: Mezmure Tewahedo 1-4 and Bichayen Aytewegnim from ethiopianorthodox.org (streamed, not copied). Titles as printed there in Latin letters (the Amharic titles are images); 4 titles differ from their file names and show both. No words yet (lines show as ♪ Line N). The "traditional songs" page (begena, zelesegna) was left out: some titles may not be mezmur and I won't guess.
- Mezmur melody lines: the app's voice detector found a pitch in only 5-33% of these choir-with-instruments recordings, so `scripts/zmelody.js` uses predominant-melody tracking (sub-harmonic summation). Agreement with the voice detector where that was confident: same note (any octave) in 94% and 98% of frames on two songs. Lines every 6-12 s, cut at the weakest moment, not by words; during instrumental breaks the line follows the instruments. Scoring check on all 68 songs (synthetic singer, 4 semitones lower and 10% slower, `scratchpad score_test.js`): the right line median 97, 99% >= 60; a different line of the same song median 40, 10% >= 60 (mezmurs repeat refrains); AUC 0.995. This tests the scoring on the extracted lines, not the extraction itself against people. Not tested on a phone.

- Mezmur words (v79, owner request: read the words while singing). No source with verified lyrics for these recordings: ethiopianorthodox.org has none (its "cover" pages are CD-cover pictures), lyric sites can't be checked against these recordings and are usually copyrighted, and the app does not invent religious text. So the singer adds them: on the Mezmur Sing screen, ✎ Add the words → type or paste one sung line per row → tap along with the recording as each line starts (words then move with the singing and become the lines that are scored) or save without timing (spread over the song, marked approximate). Stored on the phone and synced with the account (`geez-mez-words`), shown only to that person. Tested in Chromium: both ways, editing pre-fills, no errors.

## In progress
- Nothing half-done. Next: see IMPLEMENTATION_PLAN.md.

## Remaining (largest first)
See IMPLEMENTATION_PLAN.md tables. Main gaps: Zema placement (needs a teacher's levels), captions, multi-parish organisations, interface translation (Amharic), AI tutor (blocked), validation study (blocked).

## Known bugs and limits
- YouTube embeds: iOS blocks autoplay with sound; the first video needs a tap. Preloading the next video isn't possible
  with one embedded player. Embeds can be disabled by the channel owner; those videos are skipped.
- Chant estimates are not validated against teachers. Shown as estimates only.
- Age is self-declared. Comments by minors on feed videos are public.
- The coach's "weak spot" uses the uncalibrated estimate, and says so.
- Tested in desktop Chromium (Playwright) only. Not yet tested on a real iPhone or Android phone on v2.

## Technical decisions
- No framework or build step: the app is ~7,000 lines of plain JS; a migration would risk working features for no user-visible gain.
- Ranking is a weighted shuffle with stated reasons, not machine learning (transparent, works offline, no data leaves the phone).
- Video practice uses YouTube's own player API (speed, seek); no audio analysis on YouTube videos because the app can't access their sound.
- Feed preferences, follows and Not interested are stored locally and synced with the account's progress row.

## Test results (3 December 2026)
- `node tests/unit.mjs`: 11 checks passed.
- `node tests/smoke.mjs`: all pages (incl. hub, plan, create, me) in light and dark mode, axe WCAG A/AA clean, no script errors.
- update-13 on local Postgres 16: runs twice; students can't link/rate/read reports; unverified priest → draft link; verified priest → published; admin reads reports.
- Manual Playwright run: feed tabs, menu, Following, practice studio opens, coach plans for 5/10/30 minutes.

## External dependencies
Supabase (free tier), GitHub Pages, YouTube IFrame API, Cloudflare TURN (calls), ethiopianorthodox.org audio (streamed).

## Blockers needing the owner
- Run `supabase/update-14-validation.sql` (update-13 done).
- AI tutor: needs an API key and a decision on cost.
- Validation: needs teachers willing to rate recordings, and consent from the students recorded.
- Theological and liturgical classifications: need a qualified reviewer.

## Zema tab: Start = hear, sing back, score (v67)
- The Zema tab now opens with one big ▶ Start card: it plays your priest's timed lesson if you have one, otherwise today's Misbak (Ethiopian date, preferring a recording with Psalter words).
- Each line: hear it, sing it back, get a score per line; a large average score at the end, with "sing again".
- Chants without words still work (lines shown as "♪ Line N"). Other lessons and all chants sit under "Choose something else".
- Tested in Chromium (fake mic, no network): Start opens today's Misbak with 3 Psalter lines; offline shows the "couldn't load" message. Not yet tested on real phones.

## Sing screen: melody lane, tips, best-of, history (v68)
- Melody lane under the words: the line's melody shape in grey, your voice drawn in red as you sing (both centred on their own middle note, so another key or octave still lines up). Known zemas and priest lessons both supply the shape.
- After each line: score coloured green/amber/red plus one tip on the largest measured problem (which quarter was high/low, too slow/fast, rhythm, ornaments), or "Good" when none.
- Repeating a line keeps your best score for that line; the final score is the average of the best tries.
- Results: score per line as tappable chips (tap = practise that line), "Practise line N again" for the weakest line under 75 %, "sing it all again", comparison with last time and your best.
- History stays on this phone (localStorage `geez-sing-hist`, last 20 per chant). Zema tab card shows days in a row and the last score.
- Tested in Chromium with a generated recording, fake mic and a stub scorer: full run, weakest-line retry (best updated), history and Zema card. Tips checked on synthetic results. Not tested on real phones.

## Say it back, spoken openings skipped, new singing score (v69)
- **Say it back.** After hearing a line the Sing screen waits: 🎤 Say it back, 🎧 Hear again or Skip. Recording stops by
  itself 1.3 s after you stop singing (or tap ■ Done); then the score and tip stay up with Next line / Try again / Hear again.
  "Hands-free" in Options brings back the automatic flow. If nothing was heard: "I didn't hear you sing…".
- **Spoken openings skipped.** `chantStart()` (zema.js) finds where the chant begins from the pitch line (steady held notes
  vs gliding, broken speech pitch). `scripts/zintro.js` applied it to all Known-zema recordings: 659 of 1,610 start later
  (median about 3 s), 15 lines that were all speech removed; stored as item[6]. Priest lessons are checked when opened.
  Options → "Include the opening" undoes it per session. Not checked by ear.
- **New singing score.** `melodyMatch()` replaces the melody/rhythm part of `detailed()`: cleaned pitch lines (blips
  dropped, octave jumps folded), banded DTW after the best key shift, pitch closeness per reference point (exp(-(e/0.9)²)),
  rhythm from local durations after removing the overall tempo, a penalty when less than 60 % of the line was sung.
  Key and ornaments are still reported but no longer lower the score. Evaluation: TESTING.md and scripts/zeval/README.md.
- Melody lane: lines cleaned the same way; colours fixed (the voice line was drawn black). Priest-timed Known-zema lines
  now get a score too (before, lines not matching an automatic line boundary got "No score").
- Not tested on real phones; not compared with priests' ratings.

## Starting note, lines to work on, synced history (v70)
- Starting note: before your turn a 0.7 s tone plays the line's first steady note (median of the first voiced frames of the
  reference). Options → "No starting note" turns it off.
- Each finished session stores the score of every line. The Zema tab shows "Lines to work on": up to 3 lines whose most
  recent score is under 70 %, weakest first. Tapping one opens that chant (Known zema or priest lesson) at that line, alone.
  Practising a line again in the same session updates that session instead of adding a new one.
- Score history (`geez-sing-hist`) now syncs to the account with the rest of the progress (sessions keyed by time).
- Recording problems (too loud, too quiet, noisy) show as one line under the score on the Sing screen instead of a pop-up
  that covered the buttons.
- Tested in Chromium with a stub scorer (cue step, per-line history, in-place update, card, reopening at the line). Not on phones.

## Priest sees students' Sing scores (v71, needs update-20)
- When a student sings a priest's lesson on the Sing screen, each scored line is saved to `sing_scores` (best, last, tries).
- Priest → lesson page: "Students' singing" card, weakest student first, best score per line as chips.
- Priest → Progress tab: "🎤 Sing: N% over K lines · when" per student. The CSV export has three more columns.
- Student → Sing screen → Options shows who sees the scores, with Stop sharing / Share again.
- Before update-20 is run nothing breaks: the priest's card says it needs update 20 and nothing is sent.
- Tested: SQL on the local Postgres copy (run twice, access rules); priest card, Progress and the missing-table message
  in Chromium with stubbed data; the student's score call and the sharing switch with a stubbed server.

## v80 — Mezmur: lyric videos from YouTube
- Mezmur tab: new "With the words on screen" list of 23 YouTube mezmur lyric videos (data/mezmur-yt.json). Chosen by title (lyrics / በግጥም / ከግጥም ጋር) and Orthodox context; each confirmed embeddable through YouTube oEmbed on 2026-12-06.
- Tapping one opens the Learn & Practise studio: YouTube's own player, loop a part, slow down, record yourself, play yourself back.
- No score for these (the app can't read YouTube's audio). The scored albums stay below.

## v81 — See where you went off
- After each scored line, the melody lane shows your take over the melody (both stretched to the same length, centred on their own middle note, octaves folded): green within 1.5 semitones, red beyond.
- Zema and Mezmur Start cards: bars of your last 12 session scores, with recent vs first average.

## v82 — Where to work
- Final score screen lists the 3 weakest lines (under 75 %) with their words and what went wrong in the last try; tap one to practise it.

## v83 — Words for Aquaquam and Kidan
- 171 of 620 Aquaquam recordings get their Ge'ez words from the Mahlete Tsige text (awdemehret.org), looked up by the title's opening words in the matching week of year 1; words run to the end of that stanza or zik.
- 42 of 100 Kidan recordings get their words from Tselote Kidan (abbaselama.org). Titles giving first and last words ("A - B") run from A to B; a match is dropped if B is never found.
- Matches only at the start of a line, similarity ≥ 0.85, no rival match elsewhere; dropped when there is far less text than the recording sings.
- Se'atat: the only typed source found has broken lines and Amharic mixed in, so nothing is shown.
- Known zemas picker marks chants with words (📖). Words show on the Sing screen, timing approximate.

## v84 — Mezmur tab: Ge'ez mezmurs with words and a score
- New top card "Words, sound and a score": the 49 Tsige-season Ge'ez mezmurs (Aquaquam "Mezmur" groups) whose words were found. Tap → Sing screen with words, say each line back, score out of 100, "Where to work".

## v85 — Search in the Zema tab
- Search box at the top of Zema and Mezmur: every recording by title, group, category and (where found) its words, plus the YouTube lyric videos. Ge'ez spelling variants (ሠ/ሰ, ኀ/ሐ/ሀ, ዐ/አ, ፀ/ጸ, vowel forms) are folded. Tap a result to open it on the Sing screen. Index: data/zema/search.json (scripts/zsearch.py).

## v86–v89 (2026-12-07)
- v86: fixed Zema mode showing Mezmur content (missing braces).
- v87–v88: search across all Known-zema and Mezmur recordings (data/zema/search.json, scripts/zsearch.py); more categories from ethiopianorthodox.org (scripts/zbuild2.py); words found for Aquaquam, Kidan and Tsige (scripts/build-zema-words.py).
- v89: Mezmur tab lyric list grown from 23 to 74 YouTube videos (55 Amharic, 18 English, 1 Oromo); 39 have the words on screen. Filters: Words on screen / Amharic / English / All. Each video checked embeddable via oEmbed. The list now comes first in Mezmur mode. scripts/collect-lyric-mezmur.mjs added for a future API-based refresh (not scheduled).
- v90: Mezmur-mode search shows only mezmurs (mezmur albums, Ge'ez mezmurs, YouTube); no wereb or other zema.
- v91: Known zema grows to 28,199 recordings (Deggwa 10,427; Mewaseat 2,234; Aquaquam for feasts 3,446; Zimare 1,622). Audio stays on ethiopianorthodox.org.
- v92: all crawled recordings processed: 42,871 Known-zema recordings (Aquaquam for feasts 12,745; Deggwa 13,010; Wereb 3,522; Meeraf 1,711). data/zema is 99 MB, loaded in chunks.
- v93: Words box on every YouTube mezmur: anyone can type or paste the words and tap along to time them; saved on the phone and account, shown only to them. Editors can still publish words for everyone (with the writer's permission named in the source).
- v94: Known zemas: 📅 This month filter (groups named for the current Ethiopian month, jumping to today's date), group list in sections, Previous/Next chant buttons, untitled recordings named from their file.
- v95: words found for 822 more recordings (Aquaquam for feasts 493, Zimare 168, Wereb 104, Deggwa 26, Mewaseat 21, Mezmur aquaquam 7, Meeraf 3) from 31 feast Mahlet and Melka books on awdemehret.org, with stricter matching; 1,464 duplicate recordings removed (41,407 unique); per-book practice summary (chants, lines, average, days in a row), ✓ on category chips and practised chants.
- v96: Zema home: 'Today, <Ethiopian date>' card with the chants set for this day across Deggwa, Aquaquam for feasts, Zimare, Wereb, Mewaseat (data/zema/calendar.json, 193 dates); ★ save chants, 'Your saved chants' card (synced, opened by recording path so it survives rebuilds).
- v97: Mezmur section: Sunday-school mezmur book from awdemehret.org (1,688 mezmurs, wereb left out): search by first words, filter by season or saint, tap to read the site's words page inside the app while its audio plays (38 have audio); others link to a YouTube search. Only an index of opening words is stored (scripts/build-ss-mezmur.py).
- v98: Sunday-school mezmurs show their actual words in the app's own box (read live from awdemehret.org's page each time, not stored), audio above. Mezmur section no longer shows anything from ethiopianorthodox.org (Ge'ez mezmurs, the 68 albums, their weak-lines card); Mezmur search covers YouTube videos and the Sunday-school book. The data files stay in the repo, unused there.
- v99: "Listen and read the words" card at the top of the Mezmur section: 161 mezmurs with their words from Sunday-school websites (141 eotc-gssu.org with audio, 5 stmaryeotc.org with audio, video or Latin transliteration, 15 from two stmaryutah-eotc.org PDFs). Search, season filter, audio or YouTube above the words, credit and link per item; in Mezmur search, title matches first. Words stored (owner's decision; notices to send in docs/mezmur-permission.md). Not usable: Facebook (login wall, terms); St Mary's Mezmur-1.pdf (103 pages) and Tekle Sawiros book, and Melbourne Mezmur Tiraz (old Power Ge'ez font encoding: text comes out garbled).
- v100: Mezmur "Listen and read the words": (1) recordings play in a player docked above the tab bar, outside the redrawn screen, so they no longer stop when the Zema screen redraws (sync, messages) and keep playing while you scroll or change tab; same for the awdemehret.org book. (2) 🎤 Sing it back on all 145 recordings: melody lines from zmelody.js, scored /100 on the Sing screen with line-by-line feedback; words placed on the recording's lines by length, chorus (አዝ) expanded, /2/ lines counted twice. (3) Scoring for all zema and mezmur: a take that stays within half of a line's pitch range is scaled down (a monotone fell from 57-65 to 17-20 on lines moving 5-7 semitones; the same tune in another key still scores 100). (4) Titles cleaned of numbering. (5) docs/voice-assessment-roadmap.md: path to note-level feedback and teacher validation.
- v101: Mezmur section plays everything inside the app: the 15 words-only Utah items and the 1,650 awdemehret.org entries without audio removed (38 with audio stay). Feast groups in church-year order with English names and dates, and a "📅 Coming up" button for the next fixed feast. Note-by-note feedback (roadmap step 1): the recording's notes are found, each sung note compared in cents, worst issues named ("Note 3 (at 2.2 s): 50 cents flat") with ▶ Hear note; wrong note vs out of tune from the recording's own scale (step 2; the mode study in docs/voice-assessment-roadmap.md). Sing screen: 💾 Keep a take for sending to a teacher; teachers' blind rating now marks where the wrong notes were, and the admin check reports note-location agreement (step 4 tooling).
- v102: 14 more mezmurs from the ye-Orthodox Mezmur Telegram channel, each with the words from the post and the official video the post links (mostly Mahibere Kidusan Zema WeTibeb), checked as embeddable with YouTube oEmbed. Videos play inside the app (YouTube's player, words below); no sing-back score for these, since YouTube's audio can't be analysed. New feast group ልደት · Christmas (Tahsas 29) and in the Coming up button. Not added: the Kidane Mihret 2004 E.C. book (218 songs) and zetewahedo.com (6 videos), because neither pairs words with a playable recording, and matching by title through search was unreliable in tests.
- v103: Mezmur tab shows only mezmurs that can be sung back and scored (181): read the words, hear a line, it stops, sing it, score out of 100. Removed from the tab: the YouTube list and the v102 Telegram videos (YouTube audio can't be analysed) and the awdemehret index; its 38 mezmurs with audio now come with full words and scoring (2 left out: their mp3s are broken on the site). New feast group ዐውደ ዓመት (New Year). Student pitch now read with pYIN from the finished recording: on the Vocadito singing set, frames within 50 cents 86.4% → 91.8% (held-out tracks), 81.5% → 89.9% in a noisy room. End-to-end browser check: right melody 93–98, monotone 12–28.
- v104: Zema tab works like the Mezmur tab: main section "Sing it back" lists the 1,976 Known-zema lines that have words, by collection and by feast month ("This month" first); read the words, hear a line, sing it back, score. All practice tools (Known zemas, My takes, Hear the modes, Yared's signs, Pitch warm-ups, Ear check, Aquaquam rhythm, priest practice, classes, mic check, About, Werebs, Mergeta library, Saved) moved to a side bar (a row of buttons on phones); nothing removed. Mezmur tab: "＋ Add a mezmur": name and feast, words, record or choose a file, line timing (tap along, or automatic from the pauses), try it, publish to the parish group; others hear it line by line and get a score; owner/admin delete, report to admin. Needs supabase/update-21-community-mezmurs.sql.
- v105: No pause between hearing a line and singing it back. Recording starts the moment the line ends (no tap, no 0.35 s wait); the microphone is opened while the line plays and kept open until the Sing screen closes (opening it took about 0.5-1.5 s on iPhone, and the first notes were lost); the optional starting note is shorter (0.45 s). "Hear again" is on the recording screen. Hands-free now only means "go to the next line by itself". Separated vocals (Demucs) tested for mezmur melody lines: 22 vs 24 flat lines of 2,746, 93.7% pitch agreement with the current lines; not adopted.
- v106: Simpler Sing screen. Score shown as a big number out of 100 with one word (excellent, good, getting there). Start screen has one ▶ button; tap any line to start there (‹ ↻ › removed). After a line: Next line, Try again, Hear again; Hear me / Compare / Keep are small links.
- v107: A line scored 70 or more moves to the next line by itself after 2 s ("Tap Try again to stay"); below 70 it waits for Try again or Next line. Option "Always move on" keeps the old hands-free behaviour.
- v108: One search box per tab. Mezmur tab: the duplicate top search removed (it found the same list); the list filter stays. Zema tab: the top search (all zema by any word) stays; the second word box in "Sing it back" removed. Shorter card text ("Tap one: hear a line, sing it back, get a score out of 100").
- v109: The microphone opens only in the last ~1.2 s of each line (not during the whole line), because an open mic can make iPhone playback quieter; it is still ready the moment the line ends. "Recording" now shows only once the mic is really on (also after Try again), so no first notes are lost.
- v110: The 1,976 Known-zema reference lines in "Sing it back" re-read with the same pitch tracker the app uses on a student (pYIN), keeping every timing (scripts/zrepitch.mjs, zrepitch-apply.py). Check on 100 random lines from 8 collections: a faithful copy of the teacher (key changed, 5-8 % slower, room noise) averaged 80.9 against the old references and 89.9 against the new (unfairly under 70: 16 → 4); a different line averaged 31.6 → 32.9 (still low). The old lines had octave jumps (e.g. 59 → 71 → 59) that the new ones do not.
- v111: Zema AI, step 1 and 2. "🤖 Teach the AI" in the Zema side bar: students switch on "Help teach the AI" (off by default; switch off and delete any time); each scored line is then kept privately for training (recording + measurements). Priests get a blind rating queue (1-10, which quarter was wrong, note; the app score hidden). The admin downloads takes + ratings; scripts/train-rater.py learns the priests' judgement (ridge regression on the app's measurements, cross-validated by student) and writes data/ai/rater.json only if it beats the current score on held-out takes; the Sing screen then uses it ("🤖 rated like a priest"). Needs supabase/update-22-ai-training.sql.
- v112 (reverted in v113): words placed by a speech aligner (MMS forced aligner). A held-out check on 475 aligned chants then showed it was worse than the existing syllable spread (70.9% vs 77.9% of words on the right line, 105 chants where the answer is known); its confidence score did not predict accuracy. The earlier 60-clip pilot measured only whether line breaks fell in a pause, a weaker proxy. Reverted; the aligner script stays for research.
- v113: revert of v112 (Sing screen spreads words by syllable count again).
- v114: Sing screen fits small phones. After a take, Next line / Try again / Hear again were below the screen edge (iPhone SE, 667 px: cut off; 844 px: Try again half off), because the words area's scroll padding could not shrink. Now the bottom panel keeps its size, the tip and details sit under the buttons, and the colour key is one line. Measured at 375×667: all buttons on screen.
- v115: Clearer tips. A singer who stays on one pitch now gets "follow where it rises and falls" instead of a per-note "15.7 semitones flat". A note sung an octave away (out of the singer's range) is judged on the note, not reported as "12 semitones flat". The score itself is unchanged (it never used the per-note values). Checked end to end with a steady test tone over a 4-line chant.
- v116: Message and call anyone. Messages now lists everyone (People), online people first with "● online now", each with Message and 📞. Adults message and call each other directly (needs supabase/update-23-open-adult-contact.sql; until it is run, the old message request is used). The birth year is now required when creating a profile: without it a person counted as under 18 and was invisible to others, the likely reason two adults could not find each other. Children stay limited to classmates and priests who teach them. Tested with two simulated accounts (list, online status, message, call ringing) and the SQL on PostgreSQL 16 (adult-adult yes; adult-child, no birth year, blocked: no).
- v117: Smoother sing-back. (1) The microphone's audio graph is built once while the line is still playing and reused for the take (before: a new AudioContext per take, slow to start on iPhone). (2) Starting-note beep 0.35 s, recording starts 0.36 s after it (was 0.45 s + 0.5 s): beep to recording 375 ms vs 514 ms, first pitch 40 ms after (desktop Chromium, fake mic). (3) Your live pitch line is smoothed (3-point median) and short gaps are bridged. (4) Word highlight follows the recording's sung time: it waits through silences and breaths instead of moving at an even pace (needs each line's first-voice offset, now kept through cleaning). Limits: words per line are still estimated (the syllable spread), so inside a long melismatic line the highlighted word is approximate; exact timing needs a priest to time the words. iPhone timing not measured here.
- v118: Start of the take no longer cut off. iPhone's MediaRecorder drops the first part of a recording. While the microphone is warm (from the last 1.2 s of the priest's line) the app now captures it continuously into a short buffer; a take starts 0.25 s before recording begins and is saved as WAV (24 kHz, 16-bit) from those samples, and scored straight from them (no decoding step). If the capture hears nothing (e.g. the phone keeps the audio engine asleep), the MediaRecorder file is used as before. Checked in desktop Chromium with a simulated mic: take saved as WAV, scored, plays back. Not yet checked on an iPhone.
- v119: Aquaquam rhythm rebuilt on real church recordings. The old tool tapped against made-up metronome patterns; it now plays 30 s of a labelled ethiopianorthodox.org recording (ጸናጽል, መረግድ, ጽፋት, አመላለስ or ወረብ; 3 clips each) and scores taps against a beat grid found from the sound (scripts/aq-beats.py: spectral-flux onsets, tempo by autocorrelation, DP beat tracking). It accepts tapping on the beat, twice per beat, every other beat, or off-beat, and says which one you followed. The beat grids are automatic and not checked by ear. Stage order text now follows the recording sets (ቁም → ጸናጽል → መረግድ → ጽፋት → አመላለስ). Zema tools sidebar grouped into Sing / Train ear and voice / Learn / With your priest. Message icon larger (28 px, 48×44 tap area).
- v120: Zema tools sidebar stays on the left at every width: full grouped list from 600 px, a slim icon rail with short labels on phones (was a row of sideways-scrolling buttons under 900 px).
- v121: Zema tools column now stays visible inside each tool, with the open tool highlighted. Aquaquam tap-along: the TAP button now registers when the finger lands (pointerdown); before, it used click, which fires on release, roughly 50-100 ms later. New tap-delay check: 10 clicks played through the same audio path as the recordings; the median offset of your taps (clamped −50..400 ms) is saved on the phone and subtracted from later taps. Test: taps placed 100 ms after each click measured 107 ms (desktop Chromium). Not yet checked on an iPhone.
