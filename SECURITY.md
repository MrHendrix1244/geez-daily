# Security

## Principles
- Every permission is enforced in the database (row-level security, security-definer functions with explicit checks).
  Hidden buttons are convenience only.
- No secrets in the repository or the browser. The Supabase anon key is public by design; service keys, the Cloudflare
  key and VAPID private key are Supabase secrets used only by Edge Functions.
- Minimal data about minors: birth year only (to apply contact rules), no full date of birth, no location.

## Child safety (update-11)
- Unknown age counts as a minor. Minors can only be contacted by classmates, their teachers, or verified priests they asked.
- Adults (birth year 18+) can message and call each other directly (update-23, v116; before that they needed an accepted message request). Blocking stops contact both ways; messages can be reported.
- "People" list in Messages: shows adult members; children are not listed. "Online now" uses Supabase Realtime presence (nothing stored); only adults appear online, and each person can hide it ("Showing you online" toggle).
- Message reporting and admin review; blocking.
- The weekly league is opt-in and excludes minors from the public list.
- Known gap: comments on feed videos are public, including minors' comments.

## Content rules
- Chant texts (update-12) and video→lesson links (update-13) publish only when written by a verified priest or the admin; otherwise they stay drafts.
- Video reports (update-13) are readable only by the admin; rate-limited to 20 a day per user.
- Teacher ratings (update-13) are readable by the rater and the admin only.

## Recordings
- Kept takes stay in IndexedDB on the phone. Sending one to a priest requires ticking a consent box; it is never used for AI training.
- Feed and YouTube audio are never recorded or analysed.

## Checks done
- Local Postgres tests of update-10 to update-13 as admin, priest (verified and not), adult and minor.
- Output escaping: all user text goes through `esc()` before HTML insertion (reviewed in the modules touched in v2).

## Tests (update-15)
- Tries limit and hard deadline are enforced by a database trigger, not the app. Students can't delete tries on a test.
- Hiding the recording in an independent test is a screen rule only; a student can still hear it elsewhere. The app says so.
- The app's score is computed on the phone and could be altered by a determined student. The priest's marks and decision are what count; the app says so on every test.

## Chant words (update-18)
- Only a verified priest or the admin can change published words; before update-18 any priest's edit turned reviewed words back into a draft. Unverified priests write drafts only. The Edit button is hidden where the edit would be refused.

## Spreadsheet exports
- Both CSV exports (priest progress, admin validation) prefix cells starting with = + - @ with ' so spreadsheet apps don't run them as formulas.

## Practice videos
- Video messages are allowed only in a one-to-one chat where one person teaches the other (accepted teaching link or the priest's class has the student). Enforced by a restrictive insert policy (`update-19`), so the other message rules (blocking, contact limits for under-18s) still apply on top.
- Files sit in the private bucket under the sender's folder; reading uses the existing rule (only members of that conversation, via signed URLs valid for 1 hour).
- No automatic analysis of video; nothing is used for training.
- Unsending a message also removes the sender's file. If sending fails after the upload, the uploaded file is removed.

## Account deletion
- Me → Account → Delete my account. It needs the word DELETE typed in capitals.
- Order: (1) the app removes every file in the user's own folder of the `audio`, `media` and `private` buckets through the Storage API (Supabase does not allow deleting storage files from SQL); (2) `delete_my_account()` (security definer) deletes the `auth.users` row; (3) sign-out; (4) the app clears its own `geez*` keys and its IndexedDB stores (`geez-studio`, `geez-offline`, `geez-zema`) on that phone. Other sites on the same GitHub Pages origin are not touched.
- On the server, every table linked to the user is deleted by cascade, except five links that are set to empty: words and chants the user wrote (`zema_texts.author`, `reviewed_by`), videos they linked to lessons (`video_lessons.linked_by`), reports about them (`message_reports.reported_user`), and priests' ratings of their takes (`zema_ratings.student`). These rows stay without a name; the ratings belong to the priest who gave them.
- Tested on a local Postgres for a student, a priest with classes and lessons, and an admin (rolled back afterwards).
- If a file can't be removed, the account is still deleted and the user is told that the owner will remove the rest. Leftover files sit in a folder named after the deleted user id in Supabase → Storage.
- If the database step fails, the files are already gone; the user is told so plainly.

## Open items
- No independent penetration test.
- Rate limiting exists only where implemented in SQL functions; table inserts done directly by clients rely on RLS and size checks.

## Sing scores shared with the lesson's priest (update-20)
- Table `sing_scores`: student, lesson, line, best, last (0–100), tries, first 80 characters of the line's words, time. No audio.
- Row-level security: insert/update only as yourself and only for lessons `can_see_lesson()` allows; read only by the
  student and `lesson_priest()`; the priest cannot change scores; anon has no access. `record_sing()` is security invoker,
  so the same rules apply to it. Rows go with the lesson or the student's account (on delete cascade).
- Tested on the local Postgres copy: student writes and reads own rows; lesson priest reads; another user reads 0 rows and
  cannot write; a student cannot write as someone else; the priest's update changes 0 rows; anon is refused; scores clamp to 0–100.
- The student can stop sharing (Sing screen → Options); the app then sends nothing. The About page lists it.


## Mezmurs added by members (v104)
- Collection `mezmurs` in `docs` (update-21 adds it to `can_write`); audio in the private `audio` bucket, in the uploader's own folder (25 MB limit). Readable by members only; changed or deleted only by the uploader or the admin (existing policies).
- Each document holds the title, feast group, words, line timings, the melody line as numbers, the uploader's display name and user id. No email.
- Reports go privately to the admin through `report_video` with the id `mezmur:<id>`.

## Training data for the zema AI (update-22, v111)
- Off by default. A student switches on "Help teach the AI" (Zema → 🤖 Teach the AI). Only then is each scored line kept: the recording of that line (private bucket `ai`, in the student's own folder, 5 MB limit), the app's measurements and melody lines as numbers, and which reference line it was (`ai_takes`).
- Who can see it: the student, priests and the admin (row-level security on `ai_takes` and on bucket `ai`). Other members cannot.
- Priests rate takes blind (the app's score is not shown) in `ai_ratings`; a priest cannot rate their own takes. Ratings are readable by priests and the admin.
- The student can switch off at any time (no more uploads) and delete every take they gave, with its ratings, from the same screen.
- The admin's download replaces student and rater ids with short random labels; the audio stays in the private store.
- A trained rater (`data/ai/rater.json`) holds only model weights, no recordings, and is published only when it agrees with priests better than the current score on takes it was not trained on.
