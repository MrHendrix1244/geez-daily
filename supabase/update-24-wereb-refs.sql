-- Ge'ez Daily update 24: Wereb reference library (v137).
-- Adds one column to zema_texts for the facts a chanter checks besides the words:
--   meta = {mode, occasion, img (photo of the melekket in the book, "sbm:" path in the private media bucket),
--           note (what was checked, against which book), checked: [list of fields the chanter confirmed]}
-- Pronunciation with syllable breaks is stored per line, inside lines[] as "p" (no schema change needed).
-- Publishing still needs a verified priest or the admin (update-12 trigger, update-18 policy); this update makes a
-- change to meta re-stamp the reviewer, like a change to the words already does.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-12 and update-18.
-- Adds a column; no data is changed or deleted.
alter table public.zema_texts add column if not exists meta jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.zema_texts add constraint zema_texts_meta_ok check (jsonb_typeof(meta) = 'object' and pg_column_size(meta) < 8000);
exception when duplicate_object then null; end $$;

create or replace function public.zema_texts_guard() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  new.updated_at := now();
  if tg_op = 'INSERT' then new.author := auth.uid(); end if;
  if new.status = 'published' then
    if not public.is_priest(true) then new.status := 'draft'; new.reviewed_by := null; new.reviewed_at := null;
    elsif tg_op = 'INSERT' or old.status <> 'published' or new.lines is distinct from old.lines or new.meta is distinct from old.meta
      then new.reviewed_by := auth.uid(); new.reviewed_at := now(); end if;
  else new.reviewed_by := null; new.reviewed_at := null; end if;
  return new;
end $$;
