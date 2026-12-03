# Security

## Principles
- Every permission is enforced in the database (row-level security, security-definer functions with explicit checks).
  Hidden buttons are convenience only.
- No secrets in the repository or the browser. The Supabase anon key is public by design; service keys, the Cloudflare
  key and VAPID private key are Supabase secrets used only by Edge Functions.
- Minimal data about minors: birth year only (to apply contact rules), no full date of birth, no location.

## Child safety (update-11)
- Unknown age counts as a minor. Minors can only be contacted by classmates, their teachers, or verified priests they asked.
- Adults must request before messaging another adult; requests are rate-limited.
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

## Open items
- No independent penetration test.
- Rate limiting exists only where implemented in SQL functions; table inserts done directly by clients rely on RLS and size checks.
- Account deletion: handled by Supabase cascade on `auth.users`; no self-service delete button yet.
