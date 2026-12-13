-- Ge'ez Daily update 25: Milikit database (Phase 1) and reference recordings with pitch analysis (Phase 2 foundation).
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs schema.sql and update-12.
-- Creates two tables and seeds eight research IDs. No existing data is changed or deleted.
--
-- Rules:
--  * Everything is "unverified" until a qualified Zema teacher (a verified priest, or the admin) marks it verified.
--    Only a verified teacher can change a verified entry, and the change records them as its verifier, so a
--    verification always refers to what is shown now. Unverified teachers can still fill in unverified entries.
--  * The app never fills fields in by itself. Empty means "not entered", and is shown as such.
--  * A recording needs a named performer, an attribution and a permission. Permission to use a recording for
--    AI training is separate and off by default.

-- ========== 1. MILIKIT ==========
create table if not exists public.milikit (
  id text primary key check (id ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$'),   -- unique milikit ID, e.g. a research ID "G269"
  symbol text not null default '' check (char_length(symbol) <= 40),        -- the Ge'ez notation sign as written
  names text[] not null default '{}',                                       -- name, then alternative spellings
  mode text not null default '' check (mode in ('', 'ግዕዝ', 'ዕዝል', 'አራራይ')),
  source_ms text not null default '' check (char_length(source_ms) <= 300), -- source manuscript (shelfmark, folio)
  source_phrase text not null default '' check (char_length(source_phrase) <= 300), -- the Ge'ez phrase the sign comes from
  syllables text[] not null default '{}',                                   -- the syllables it is sung on
  ornament text not null default '' check (char_length(ornament) <= 1000),  -- vocal ornamentation, in a teacher's words
  variations text not null default '' check (char_length(variations) <= 1000), -- acceptable melodic variations
  ref text not null default '' check (char_length(ref) <= 500),             -- research reference (citation, page)
  ref_checked boolean not null default false,                               -- ID and fields checked against that reference
  notes text not null default '' check (char_length(notes) <= 1000),
  status text not null default 'unverified' check (status in ('unverified', 'verified')),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.milikit enable row level security;
drop policy if exists "members read milikit" on public.milikit;
create policy "members read milikit" on public.milikit for select to authenticated using (public.is_member() or public.is_admin());
drop policy if exists "teachers add milikit" on public.milikit;
create policy "teachers add milikit" on public.milikit for insert to authenticated with check (public.is_priest());
drop policy if exists "teachers edit milikit" on public.milikit;
create policy "teachers edit milikit" on public.milikit for update to authenticated
  using (public.is_priest() and (status = 'unverified' or public.is_priest(true))) with check (public.is_priest());
drop policy if exists "admin deletes milikit" on public.milikit;
create policy "admin deletes milikit" on public.milikit for delete to authenticated using (public.is_admin());
revoke all on public.milikit from anon;
grant select, insert, update, delete on public.milikit to authenticated;

create or replace function public.milikit_guard() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  new.updated_at := now();
  if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
  if new.status = 'verified' then
    if not public.is_priest(true) then new.status := 'unverified';
    elsif tg_op = 'UPDATE' and old.status = 'verified' and (new.symbol, new.names, new.mode, new.source_ms, new.source_phrase, new.syllables, new.ornament, new.variations)
      is distinct from (old.symbol, old.names, old.mode, old.source_ms, old.source_phrase, old.syllables, old.ornament, old.variations)
      then new.verified_by := auth.uid(); new.verified_at := now();
    elsif tg_op = 'INSERT' or old.status <> 'verified' then new.verified_by := auth.uid(); new.verified_at := now(); end if;
  end if;
  if new.status = 'unverified' then new.verified_by := null; new.verified_at := null; end if;
  return new;
end $$;
drop trigger if exists milikit_guard on public.milikit;
create trigger milikit_guard before insert or update on public.milikit for each row execute function public.milikit_guard();

-- ========== 2. REFERENCE RECORDINGS (several per milikit; natural variation is kept, not averaged away) ==========
create table if not exists public.milikit_recordings (
  id uuid primary key default gen_random_uuid(),
  milikit_id text not null references public.milikit(id) on delete cascade on update cascade,
  audio text not null check (char_length(audio) between 4 and 600),        -- "sbm:<path>" in the media bucket, or an https URL
  t0 real check (t0 is null or t0 >= 0),                                    -- where the milikit is sung in the recording (s)
  t1 real check (t1 is null or t1 > t0),
  performer text not null check (char_length(performer) between 1 and 120),
  performer_role text not null default '' check (char_length(performer_role) <= 60),
  school text not null default '' check (char_length(school) <= 120),       -- ቤት / tradition, as the performer states it
  source_url text not null default '' check (char_length(source_url) <= 600),
  attribution text not null check (char_length(attribution) between 3 and 500),
  permission text not null check (permission in ('performer_consent', 'own_recording', 'published_source_link', 'licensed')),
  permission_note text not null default '' check (char_length(permission_note) <= 500),
  ai_training_ok boolean not null default false,                            -- separate, explicit; off by default
  analysis jsonb check (analysis is null or (jsonb_typeof(analysis) = 'object' and pg_column_size(analysis) < 200000)),
  analysis_status text not null default 'pending' check (analysis_status in ('pending', 'browser', 'librosa', 'failed')),
  status text not null default 'unverified' check (status in ('unverified', 'verified')),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  uploaded_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists milikit_recordings_mid on public.milikit_recordings(milikit_id);
alter table public.milikit_recordings enable row level security;
drop policy if exists "members read milikit recordings" on public.milikit_recordings;
create policy "members read milikit recordings" on public.milikit_recordings for select to authenticated using (public.is_member() or public.is_admin());
drop policy if exists "teachers add milikit recordings" on public.milikit_recordings;
create policy "teachers add milikit recordings" on public.milikit_recordings for insert to authenticated with check (public.is_priest());
drop policy if exists "teachers edit milikit recordings" on public.milikit_recordings;
create policy "teachers edit milikit recordings" on public.milikit_recordings for update to authenticated
  using (public.is_priest() and (status = 'unverified' or public.is_priest(true))) with check (public.is_priest());
drop policy if exists "uploader or admin deletes milikit recordings" on public.milikit_recordings;
create policy "uploader or admin deletes milikit recordings" on public.milikit_recordings for delete to authenticated using (public.is_admin() or uploaded_by = auth.uid());
revoke all on public.milikit_recordings from anon;
grant select, insert, update, delete on public.milikit_recordings to authenticated;

create or replace function public.milikit_rec_guard() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  if tg_op = 'INSERT' then new.uploaded_by := auth.uid(); end if;
  -- the analysis script (service role, auth.uid() is null) may write analysis only
  if new.status = 'verified' and auth.uid() is not null then
    if not public.is_priest(true) then new.status := 'unverified';
    elsif tg_op = 'INSERT' or old.status <> 'verified' or (new.audio, new.t0, new.t1) is distinct from (old.audio, old.t0, old.t1)
      then new.verified_by := auth.uid(); new.verified_at := now(); end if;
  end if;
  if new.status = 'unverified' then new.verified_by := null; new.verified_at := null; end if;
  return new;
end $$;
drop trigger if exists milikit_rec_guard on public.milikit_recordings;
create trigger milikit_rec_guard before insert or update on public.milikit_recordings for each row execute function public.milikit_rec_guard();

-- names of verifiers without exposing other profile rows
create or replace function public.milikit_verifier(u uuid) returns text language sql stable security definer set search_path = public
as $$ select display_name from profiles where id = u and (role = 'priest' or public.is_admin()) $$;
grant execute on function public.milikit_verifier(uuid) to authenticated;

-- ========== 3. SEED: eight research IDs, ID and citation only ==========
-- The IDs come from the app owner, citing Shelemay, Jeffery & Monson (1993). They have NOT been checked against the
-- paper (ref_checked = false). Every other field is left empty for a teacher to fill in from the source.
insert into public.milikit (id, ref, ref_checked, status) values
  ('G269', 'Shelemay, Jeffery & Monson (1993), Oral and written transmission in Ethiopian Christian chant, Early Music History 12: 55–117. doi:10.1017/S0261127900000139. ID as supplied; page not yet checked.', false, 'unverified'),
  ('G200', 'Shelemay, Jeffery & Monson (1993), Oral and written transmission in Ethiopian Christian chant, Early Music History 12: 55–117. doi:10.1017/S0261127900000139. ID as supplied; page not yet checked.', false, 'unverified'),
  ('G186', 'Shelemay, Jeffery & Monson (1993), Oral and written transmission in Ethiopian Christian chant, Early Music History 12: 55–117. doi:10.1017/S0261127900000139. ID as supplied; page not yet checked.', false, 'unverified'),
  ('G88',  'Shelemay, Jeffery & Monson (1993), Oral and written transmission in Ethiopian Christian chant, Early Music History 12: 55–117. doi:10.1017/S0261127900000139. ID as supplied; page not yet checked.', false, 'unverified'),
  ('G11',  'Shelemay, Jeffery & Monson (1993), Oral and written transmission in Ethiopian Christian chant, Early Music History 12: 55–117. doi:10.1017/S0261127900000139. ID as supplied; page not yet checked.', false, 'unverified'),
  ('G60',  'Shelemay, Jeffery & Monson (1993), Oral and written transmission in Ethiopian Christian chant, Early Music History 12: 55–117. doi:10.1017/S0261127900000139. ID as supplied; page not yet checked.', false, 'unverified'),
  ('G86',  'Shelemay, Jeffery & Monson (1993), Oral and written transmission in Ethiopian Christian chant, Early Music History 12: 55–117. doi:10.1017/S0261127900000139. ID as supplied; page not yet checked.', false, 'unverified'),
  ('G17',  'Shelemay, Jeffery & Monson (1993), Oral and written transmission in Ethiopian Christian chant, Early Music History 12: 55–117. doi:10.1017/S0261127900000139. ID as supplied; page not yet checked.', false, 'unverified')
on conflict (id) do nothing;
