# Ge'ez Daily

An app for learning Ge'ez and practising zema, tied to the feasts of the Ethiopian Orthodox Tewahedo Church.

- **Learn:** 18 units of Ge'ez with lessons, a grammar guide and the fidel chart.
- **Zema:** your priest records a chant; you sing it back and are scored on melody, rhythm, ornaments, pitch and words. Word-level comparison is experimental.
- **Messages & reviews:** group chat, direct messages, and sending recordings to your priest for comments.
- **Calendar, Library, Theology:** feasts of the day, saints, prayers, history, comparative theology and the Church Fathers.

It is a web app: it runs in Safari or Chrome and can be added to the home screen, where it works like an installed app (own icon, full screen, offline, microphone).

## Setup (once)

### 1. Create the database (Supabase)
1. Sign in at supabase.com and open your project (or click **New project**).
2. Open **SQL Editor → New query**.
3. Open `supabase/schema.sql` from this repository and copy all of it into the editor.
4. **Change the two codes** on the lines marked `CHANGE ME`:
   - `join_code`: give this to your priest and classmates so they can join.
   - `admin_code`: keep this to yourself. Whoever joins with it becomes admin and can remove any message or recording.
5. Click **Run**. It should finish with "Success. No rows returned".

### 2. Connect the app to the database
1. In Supabase open **Project Settings → API**.
2. Copy the **Project URL** and the **anon public** key into `config.js`.
   Both are safe to publish: the database's security rules decide what anyone can do.

### 3. Put the app online
Pick one:
- **GitHub Pages:** in this repository open **Settings → General → Danger zone → Change visibility → Public**, then **Settings → Pages → Source: Deploy from a branch → main → / (root) → Save**. The app appears at `https://<your-username>.github.io/geez-daily/` after a minute or two. (Pages on a private repository needs a paid GitHub plan.)
- **Netlify** (keeps the repository private): sign in at netlify.com with GitHub → **Add new site → Import an existing project → GitHub → geez-daily** → Deploy. No build settings are needed.

### 4. Supabase sign-in settings
In Supabase open **Authentication → URL Configuration** and set **Site URL** to your app's address from step 3. This makes the confirmation and password-reset emails link back to the app.

### 5. Database updates
Run each file in `supabase/` named `update-…` in number order (SQL Editor → New query → paste → Run). Each is safe to run twice.

### 6. Voice and video calls (Cloudflare TURN)
Calls work device to device. About 1 in 5 connections (mostly on mobile data) cannot connect directly and need a relay (TURN server). The app gets relay passwords from a small Supabase function, so the Cloudflare key never reaches the phone.
1. Run `supabase/update-6-calls.sql` (step 5).
2. Cloudflare dashboard → **Realtime → TURN Server → Create**. Note the **Turn Token ID** and **API Token**.
3. Supabase → **Edge Functions → Secrets** → add `CF_TURN_KEY_ID` (the Turn Token ID) and `CF_TURN_API_TOKEN` (the API Token).
4. Supabase → **Edge Functions → Deploy a new function → Via Editor**, name it `turn`, paste `supabase/functions/turn/index.ts`, **Deploy**.

Without step 2–4, calls still work on most Wi-Fi networks but can fail on mobile data.

## Installing on an iPhone
Open the app's address in **Safari** → **Share** → **Add to Home Screen**. Open it from the new icon, tap the message button (top right) → **Sign in or join** → create an account → confirm the email → sign in → enter the join code.

## How it is built
- `index.html`: the page and styles; `js/`: the app's modules; `vendor/supabase.js`: the Supabase client library (v2.120.0, bundled so the app needs no other website).
- `js/backend.js`: sign-in, the join code, the shared documents, recordings (private storage bucket) and the account screen.
- `supabase/schema.sql`: tables and security rules. Personal data (messages, recordings sent for review, reviews) can only be written by its author; only group members can read anything; recordings are in a private bucket.
- `sw.js` and `manifest.webmanifest`: offline support and home-screen install.

## Known limits
- Zema scoring and the word check were tested with generated voices, not yet with real singers.
- Phone notifications when the app is closed are not built yet. The app shows a badge and an in-app alert while it is open.
- Private messages (update-5) can only be read by the people in the conversation; the database owner (whoever has the Supabase login) can still read stored data. Call sound and video are not stored.
- Calls only ring while the other person has the app open; group calls are limited to 6 people.
