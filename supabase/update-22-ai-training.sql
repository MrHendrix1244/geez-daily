-- Ge'ez Daily update 22: training data for the zema AI ("rates like the priest").
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
--
-- ai_takes: one sung line a student chose to give for training (switch "Help teach the AI", off by default).
--   Holds what the app measured (scores and melody lines as numbers), which reference line it was, and the
--   recording in a separate private bucket 'ai'. Readable only by the student, priests and the admin.
-- ai_ratings: a priest's blind rating of a take (1-10 overall, optional quarters that were wrong, a short note).
--   The priest does not see the app's score while rating. Readable by priests and the admin.
-- Students can delete their own takes (the rating goes with it); turning the switch off stops new uploads.

create table if not exists public.ai_takes (
  id uuid primary key default gen_random_uuid(),
  student uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_key text not null check (char_length(item_key) between 1 and 400),
  line int not null default 0 check (line between 0 and 999),
  ref jsonb not null check (jsonb_typeof(ref) = 'object' and pg_column_size(ref) < 2000),       -- {src, a, b, title, words}
  feats jsonb not null check (jsonb_typeof(feats) = 'object' and pg_column_size(feats) < 60000), -- app measures + melody lines
  app_score int check (app_score between 0 and 100),
  audio text check (audio is null or char_length(audio) <= 300),                                -- path in bucket 'ai'
  consent_v int not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists ai_takes_created on public.ai_takes (created_at desc);
alter table public.ai_takes enable row level security;
drop policy if exists "student gives take" on public.ai_takes;
create policy "student gives take" on public.ai_takes for insert to authenticated with check (student = auth.uid() and public.is_member());
drop policy if exists "student, priests, admin read takes" on public.ai_takes;
create policy "student, priests, admin read takes" on public.ai_takes for select to authenticated using (student = auth.uid() or public.is_priest() or public.is_admin());
drop policy if exists "student or admin deletes take" on public.ai_takes;
create policy "student or admin deletes take" on public.ai_takes for delete to authenticated using (student = auth.uid() or public.is_admin());
revoke update on public.ai_takes from anon, authenticated;
grant select, insert, delete on public.ai_takes to authenticated;

create table if not exists public.ai_ratings (
  take_id uuid not null references public.ai_takes(id) on delete cascade,
  rater uuid not null default auth.uid() references auth.users(id) on delete cascade,
  overall int not null check (overall between 1 and 10),
  parts int[] not null default '{}' check (array_length(parts, 1) is null or array_length(parts, 1) <= 4),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  primary key (take_id, rater)
);
alter table public.ai_ratings enable row level security;
drop policy if exists "priests rate others' takes" on public.ai_ratings;
create policy "priests rate others' takes" on public.ai_ratings for insert to authenticated with check (
  rater = auth.uid() and public.is_priest() and exists (select 1 from ai_takes t where t.id = take_id and t.student <> auth.uid()));
drop policy if exists "priests and admin read ratings" on public.ai_ratings;
create policy "priests and admin read ratings" on public.ai_ratings for select to authenticated using (public.is_priest() or public.is_admin());
drop policy if exists "rater or admin deletes rating" on public.ai_ratings;
create policy "rater or admin deletes rating" on public.ai_ratings for delete to authenticated using (rater = auth.uid() or public.is_admin());
revoke update on public.ai_ratings from anon, authenticated;
grant select, insert, delete on public.ai_ratings to authenticated;

-- private bucket for the recordings: the student uploads into their own folder; the student, priests and the admin can listen
insert into storage.buckets (id, name, public, file_size_limit)
values ('ai', 'ai', false, 5242880)          -- 5 MB per line
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
drop policy if exists "ai: student uploads own folder" on storage.objects;
create policy "ai: student uploads own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'ai' and public.is_member() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "ai: student, priests, admin listen" on storage.objects;
create policy "ai: student, priests, admin listen" on storage.objects for select to authenticated
  using (bucket_id = 'ai' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_priest() or public.is_admin()));
drop policy if exists "ai: student or admin removes" on storage.objects;
create policy "ai: student or admin removes" on storage.objects for delete to authenticated
  using (bucket_id = 'ai' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
