# Implementation plan (v2: feed and Zema first)

Product direction (December 2026): Ge'ez Daily is an Ethiopian Orthodox content-discovery and Zema-learning app.
Flagships: (1) a full-screen vertical EOTC video feed as Home, (2) Zema learning, practice and assessment.
Ge'ez, theology, library, calendar and Sunday-school tools stay, behind the Learn tab.

Priority guide: Zema 45% · feed 30% · teachers and Sunday school 10% · Ge'ez, theology, library, calendar 10% · other 5%.

`main` is what GitHub Pages serves. The owner has given standing approval to merge tested work; large changes are still built on a branch first and merged once tests pass.
Checkpoint of the last approved state: branch `checkpoint-before-v2`.

## Architecture constraints (decide nothing that ignores these)
- Static PWA on GitHub Pages: plain JavaScript, no build step, no bundler. Keep it that way unless a phase cannot work without one.
- Supabase (free tier) for accounts, database with row-level security, storage and two Edge Functions (`push`, `turn`).
- No paid services without the owner's approval. Anything needing one is built as an interface and documented as blocked.
- Feed videos are YouTube embeds or links from other platforms. The app never downloads or rehosts them, and nothing is drawn over YouTube's player.
- Chant reference audio from ethiopianorthodox.org is streamed only; permission request drafted in `docs/permission-email.md`.

## Phase 1: immersive EOTC feed
| Item | State |
|---|---|
| Feed is Home again (was behind a switch since the Today plan) | done (v2) |
| Full-screen vertical feed, snap scrolling, one player, auto-pause, tap to play, sound toggle | existed; kept |
| Tabs: For you, Following, Zema, Wereb, Aquaquam, Teachings; More sheet for the rest | done (v2) |
| Follow creators, Not interested, Report, Why am I seeing this? | done (v2; report needs update-13) |
| Transparent ranking: unseen first, likes/saves/follows/practice, today's feast; or Shuffle / Newest first | done (v2) |
| Saved, watch history, reset recommendations, hide categories, low-data mode | done (v2) |
| Keyboard: ↑/↓, j/k, m | done (v2) |
| Search (Ge'ez/English titles) | existed (Explore) |
| Playlists | done (personal, synced; priests share with classes and students, update-16) |
| Captions / lyrics / translations per video | done for chant videos: priests type the words and tap-time each line in Learn & Practise (zema_texts, key yt:<id>); verified priest publishes; synced highlight, tap a line to loop |
| Creator profiles with credentials | partial: creator pages for channels and members (videos, Follow, Play all); credentials only for verified priests, not YouTube channels |
| Admin video dashboard: add links, upload, categories, approve, block channels | existed (Review sheet); featuring and scheduling done (start date, 1/3/7 days, first in For you until seen) |
| Continue watching | done: positions saved every 5 s for videos over 1 min (YouTube player API), resume, Start over, Continue watching list |

## Phase 2: Zema learning studio
| Item | State |
|---|---|
| Learn & Practise from a feed video → video practice studio | done (v2) |
| Video studio: speed (pitch kept by YouTube), A–B loop, nudge, saved phrases, notes, record along/alone, countdown, level meter, keep take | done (v2) |
| Link a video to a Known-zemas lesson (verified priests publish) | done (v2, needs update-13) |
| Ask for a lesson | done (v2, needs update-13) |
| Known zemas: line-by-line echo, slow, loop, drill, synced text, timing editor, takes, review ladder | existed |
| Practice Studio (kept takes, send to priest with consent) | existed |
| Waveform view with drag-to-select | done (kept takes; melody line in Known zemas) |
| Teacher-uploaded lessons with phrases and annotations (own audio) | done: priests mark phrases with notes on the lesson waveform (update-17); students loop each |

## Phase 3: assessment and examinations
| Item | State |
|---|---|
| Pitch: YIN; comparison: key-shift-invariant DTW on contours; quarter-by-quarter observations | existed |
| Feedback labelled as estimates, measurements hidden by default | existed |
| Personal Zema coach (5/10/20/30-minute plan from own history) | done (v2) |
| Teacher ratings for validation: priests rate received takes blind (long-press a voice message → ⭐ Rate) | done (update-13/14) |
| Students may share the app's estimate for a sent take (separate opt-in box, numbers only) | done (update-14) |
| Admin screen: priest–priest agreement, app–priest rank correlation, CSV export | done (Me → Checking the app's feedback) |
| Signal-quality gate (too quiet/clipped/noisy → re-record) | done: clipping, quiet, room noise, little pitched voice; thresholds are rules of thumb, not tuned |
| Multiple references per chant | partial (Mergeta library compares against several singers) |
| Independent test: sing lines from memory, no reference; per-line estimates at the end, weakest lines, comparison with your last test, keep takes | done |
| Practice test | existing line practice (Echo, Drill) serves this |
| Teacher-assigned exams with rubrics and deadlines | done (update-15) |
| Offline lessons (save a priest's lesson, practise without internet) | done |
| Placement test | done for Ge'ez vocabulary; Zema placement not started |
| Validation study | not started: needs consented recordings from real teachers and students (see TESTING.md) |

## Phase 4: Wereb and Aquaquam
Video studio (above) already gives slow motion (0.5×), loops and phrase markers for movement videos.
Done: student practice videos in the priest–student chat, with teacher feedback tied to moments (0.25×, frame steps, mirror, A–B loop; update-19). Not started: movement scoring (deliberately deferred until validated).

## Phase 5: community and education
Existing: classes with codes, due dates, teacher progress view, Ge'ez course with FSRS, library with search and word lookup,
theology, calendar. Done: priest CSV export of class progress. Not started: multi-parish organisations, attendance, terms, AI tutor (blocked: needs an API key and approval for its cost).

## Phase 6: production readiness
Ongoing: tests run on each commit (unit, smoke, accessibility). Not started: load testing, full security review by a second person.
