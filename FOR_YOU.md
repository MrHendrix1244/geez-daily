# Things that need you

Work continues without waiting for these. When you're back, ask "what do I need to do?" and go through this list.

## Open
1. **Run database update 16 (shared playlists).** Supabase → SQL Editor → New query → paste
   https://github.com/MrHendrix1244/geez-daily/blob/main/supabase/update-16-playlists.sql → Run. Safe to run twice.
   Until then, priests see "Needs database update 16" when sharing.
2. **Run database update 17 (lesson phrases).** Same steps, file:
   https://github.com/MrHendrix1244/geez-daily/blob/main/supabase/update-17-lesson-phrases.sql
3. **Run database update 18 (protects reviewed chant words).** Same steps, file:
   https://github.com/MrHendrix1244/geez-daily/blob/main/supabase/update-18-texts-guard.sql
4. **Run database update 19 (practice videos between priest and student).** Same steps, file:
   https://github.com/MrHendrix1244/geez-daily/blob/main/supabase/update-19-video-messages.sql
   Until then the 🎬 button appears but sending says the database refused it.
   Storage note: the free Supabase plan has 1 GB of file storage. A video recorded in the app is about 7 MB a minute,
   so roughly 140 one-minute videos fill it (with voice notes and photos sharing the space). Check Supabase → Storage
   now and then; unsent videos are removed automatically.
5. **Try on your phone** (nothing below has been tried on a real phone yet):
   - Zema → My takes → 〰 Waveform: drag across, play the part, keep it.
   - Known zemas: drag across the melody line to mark a part.
   - Feed → ⋯ More → Add to playlist; More ▾ → Playlists → Play.
   - Learn (Ge'ez course) → "Already know some Ge'ez?" placement test.
   - Watch a feed video longer than 1 minute for 30 s, scroll away and back: it should resume ("Resuming at …").
   - Save a lesson (⬇ Save on the lesson), switch on airplane mode, open Zema → Saved lessons, loop a phrase and sing it.
   - Open the app in Safari on iPhone (my tests ran only in Chrome; Safari isn't available in my test setup).
   - Sing very close and loud, then normally, in Known zemas: the "Recording check" notice should appear only for the first.
   - After update 19: as a student, open the chat with your priest → 🎬 → record 10 s → Send. As the priest, open it, try 0.25×, frame steps, Mirror, A–B loop, and send a comment; tap the 🎬 time chip in the chat. On iPhone this is the riskiest part (Safari records MP4, Chrome records WebM; both should play on both).
   - Me → Account → Delete my account, on a spare test account (not yours). It should end with the message that your account, files and this phone's app data were deleted.
6. **Ask a priest to add words to one chant video** (feed → 🎓 Learn & Practise → ✎ Add the words). The app has none until a priest types them; nothing is filled in automatically.
7. **Ask a teacher to check the placement test's pass mark** (3 of 4 words per unit). It is a starting guess, not validated.
8. **Zema placement: needs a teacher's levels.** The app has no graded Zema course to place students into. If a teacher lists the stages (for example: ear and modes → Yared's signs → simple wereb → longer chants) and what a student must manage at each, I can build the test from that.

## Done
- Update 13, 14, 15 run (3 December 2026).
