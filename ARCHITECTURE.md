# Architecture

## Overview
A static Progressive Web App (HTML, CSS, plain JavaScript, no build step) served by GitHub Pages, with Supabase as the backend.

```
Browser (PWA, service worker sw.js)
 ├─ index.html: styles, nav, script tags (load order matters: shared modules before app.js)
 ├─ js/*.js: one global module per feature (IIFE returning an object)
 └─ localStorage / IndexedDB: progress, preferences, kept takes
Supabase
 ├─ Auth (email + password)
 ├─ Postgres with row-level security (schema.sql + update-2 … update-13)
 ├─ Storage (uploaded videos, voice messages)
 └─ Edge Functions: push (Web Push), turn (Cloudflare TURN credentials)
Third parties: YouTube IFrame API (feed and video practice), ethiopianorthodox.org (chant audio, streamed)
```

## Main modules
| File | Role |
|---|---|
| `js/app.js` | routing (`go(tab)`), views for Learn/Library/Theology/Calendar, lesson engine, `window.__geez` API |
| `js/home.js` | the feed: ordering, slides, YouTube player, menus, panels, review sheet |
| `js/vpractice.js` | Learn & Practise video studio |
| `js/zema.js` | Zema page, pitch detection (YIN), DTW comparison, tone synthesis (WAV clips) |
| `js/zema-known.js` | Known zemas: catalogue, line player, drills, synced texts, results |
| `js/zema-train.js` | modes and signs training, Zema school hub |
| `js/coach.js` | daily practice planner |
| `js/review.js`, `js/fsrs.js` | spaced repetition queue and FSRS-5 scheduler |
| `js/studio.js` | kept takes (IndexedDB), send to priest |
| `js/social.js`, `js/chat.js`, `js/calls.js` | profiles, messages, classes, calls |
| `js/sync.js` | syncs listed localStorage keys to the account's progress row |
| `js/reader.js`, `js/libsearch.js` | book reader with word lookup, all-books search |

## Routing
`go(tab)` renders `VIEWS[tab]`. Bottom tabs: `today` (feed, id kept for old links), `zema`, `create`, `hub` (Learn), `me`.
`NAV_OF` maps inner pages (`learn`, `lib`, `theo`, `cal`, `plan`, `teach`, `msg`) to the tab that lights up.

## Data ownership
- Personal learning data lives on the phone first and syncs to `progress` (one row per user, RLS: own row only).
- Shared content (videos, chant texts, lesson links) lives in Supabase tables with publish rules enforced in SQL
  (triggers or security-definer functions), never only in the UI.

## Why no framework
The codebase is small enough to read end to end, works offline without a build, and is deployed by pushing files.
A framework migration would cost weeks and risk regressions for no user-visible benefit at this size.
Revisit if the code passes ~20,000 lines or several people work on it at once.
