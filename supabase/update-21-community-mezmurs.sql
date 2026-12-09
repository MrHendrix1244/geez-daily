-- Ge'ez Daily update 21: mezmurs added by members (Mezmur tab → "＋ Add a mezmur").
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Changes one function only.
--
-- Adds the 'mezmurs' collection to the list members may write to. Each document is one mezmur: title, feast group,
-- words with line timings, the melody line (numbers) and a link to the recording in the existing private 'audio'
-- bucket (members only, uploaded into the member's own folder). Existing rules still apply: every member can read
-- them; only the person who added one (or the admin) can change or delete it. Reports use the existing
-- report_video function (update 13) with the id "mezmur:<id>", so they reach the admin privately.
create or replace function public.can_write(c text, i text) returns boolean language sql stable
as $$
  select case
    when c in ('people','msgs','subs','revs') then i = auth.uid()::text
    when c ~ '^(subs|revs)/[^/]+/audio$' then split_part(c, '/', 2) = auth.uid()::text
    when c in ('lines','recs','audio','videos','mezmurs') then true
    when c = 'config' then public.is_admin()
    else false end
$$;
