-- Ge'ez Daily update 17: phrases marked on a priest's lesson recording (start, end, note), so students can loop each one.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-5 first.
-- Adds one column; changes and deletes no existing data. Only the lesson's priest can change it (existing policy
-- "priests edit lessons"); students who can see the lesson can read it.
alter table public.lessons add column if not exists phrases jsonb
  check (phrases is null or (jsonb_typeof(phrases) = 'array' and jsonb_array_length(phrases) <= 60 and pg_column_size(phrases) < 20000));
-- [{a: start seconds, b: end seconds, note: text up to 300 characters}]
