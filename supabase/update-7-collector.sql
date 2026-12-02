-- Ge'ez Daily update 7: lets the video collector (GitHub Actions, using the Supabase secret key) read and add videos.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
grant usage on schema public to service_role;
grant select, insert, update on public.docs to service_role;
