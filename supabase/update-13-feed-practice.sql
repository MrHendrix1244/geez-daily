-- Ge'ez Daily update 13: Learn & Practise links, lesson requests, video reports, and teacher ratings for checking
-- the automatic chant feedback against real teachers.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-11 and update-12 first.
-- Adds tables and functions only; changes and deletes no existing data.

-- ========== 1. VIDEO → LESSON LINKS ==========
-- A priest links a feed video (YouTube id) to a recording in Known zemas (its place in the catalogue).
-- Only a VERIFIED priest or the admin can publish a link; an unverified priest's link stays a draft.
create table if not exists public.video_lessons (
  yt text primary key check (yt ~ '^[A-Za-z0-9_-]{6,20}$'),
  loc jsonb not null check (jsonb_typeof(loc) = 'object' and pg_column_size(loc) < 400),   -- {cat, g, i}
  note text not null default '' check (char_length(note) <= 200),
  status text not null default 'draft' check (status in ('draft','published')),
  linked_by uuid default auth.uid() references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.video_lessons enable row level security;
drop policy if exists "read published links" on public.video_lessons;
create policy "read published links" on public.video_lessons for select to anon, authenticated using (status = 'published' or public.is_priest());
revoke insert, update, delete on public.video_lessons from anon, authenticated;
grant select on public.video_lessons to anon, authenticated;

create or replace function public.link_video_lesson(p_yt text, p_loc jsonb, p_note text default '') returns text
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  if not public.is_priest() then raise exception 'only priests can link lessons'; end if;
  st := case when public.is_priest(true) then 'published' else 'draft' end;
  insert into video_lessons(yt, loc, note, status, linked_by) values (p_yt, jsonb_build_object('cat', p_loc->'cat', 'g', p_loc->'g', 'i', p_loc->'i'), left(coalesce(p_note, ''), 200), st, auth.uid())
    on conflict (yt) do update set loc = excluded.loc, note = excluded.note, status = excluded.status, linked_by = auth.uid(), updated_at = now();
  return st;
end $$;
create or replace function public.unlink_video_lesson(p_yt text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_admin() or exists (select 1 from video_lessons where yt = p_yt and (linked_by = auth.uid() or public.is_priest(true)))) then raise exception 'not allowed'; end if;
  delete from video_lessons where yt = p_yt;
end $$;

-- ========== 2. "ASK FOR A LESSON" ==========
create table if not exists public.lesson_requests (
  yt text not null check (yt ~ '^[A-Za-z0-9_-]{6,20}$'),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 300),
  created_at timestamptz not null default now(),
  primary key (yt, user_id)
);
alter table public.lesson_requests enable row level security;
drop policy if exists "own requests" on public.lesson_requests;
create policy "own requests" on public.lesson_requests for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.lesson_requests from anon, authenticated;
grant select on public.lesson_requests to authenticated;
create or replace function public.request_lesson(yt text, title text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if (select count(*) from lesson_requests where user_id = auth.uid() and created_at > now() - interval '1 day') >= 30 then raise exception 'too many requests today'; end if;
  insert into lesson_requests(yt, user_id, title) values (request_lesson.yt, auth.uid(), left(coalesce(request_lesson.title, ''), 300)) on conflict do nothing;
end $$;
-- priests see which videos are most wanted (no names)
create or replace function public.lesson_request_counts() returns table(yt text, title text, n bigint, last_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.yt, max(r.title), count(*), max(r.created_at) from lesson_requests r
  where public.is_priest() and not exists (select 1 from video_lessons l where l.yt = r.yt and l.status = 'published')
  group by r.yt order by count(*) desc, max(r.created_at) desc limit 200 $$;

-- ========== 3. VIDEO REPORTS ==========
create table if not exists public.video_reports (
  id bigserial primary key,
  vid text not null check (char_length(vid) <= 200),
  yt text not null default '' check (char_length(yt) <= 20),
  title text not null default '' check (char_length(title) <= 300),
  why text not null check (char_length(why) between 1 and 500),
  reporter uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now()
);
alter table public.video_reports enable row level security;
drop policy if exists "admin reads video reports" on public.video_reports;
create policy "admin reads video reports" on public.video_reports for select to authenticated using (public.is_admin());
drop policy if exists "admin closes video reports" on public.video_reports;
create policy "admin closes video reports" on public.video_reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke insert, delete on public.video_reports from anon, authenticated;
grant select, update on public.video_reports to authenticated;
create or replace function public.report_video(vid text, yt text, title text, why text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if (select count(*) from video_reports where reporter = auth.uid() and created_at > now() - interval '1 day') >= 20 then raise exception 'too many reports today'; end if;
  insert into video_reports(vid, yt, title, why, reporter) values (report_video.vid, left(coalesce(report_video.yt, ''), 20), left(coalesce(report_video.title, ''), 300), left(report_video.why, 500), auth.uid());
end $$;

-- ========== 4. TEACHER RATINGS (validation of the automatic chant feedback) ==========
-- A teacher rates a student's take on a 1–5 scale BEFORE seeing the app's estimate. The app's estimate is stored
-- alongside. Comparing the two over many takes shows whether the estimate agrees with teachers at all.
-- Takes are referenced, not copied: take_ref is the message or take id the teacher listened to.
create table if not exists public.zema_ratings (
  id bigserial primary key,
  take_ref text not null check (char_length(take_ref) between 1 and 200),
  item_key text not null default '' check (char_length(item_key) <= 400),
  student uuid references auth.users(id) on delete set null,
  rater uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ratings jsonb not null check (jsonb_typeof(ratings) = 'object' and pg_column_size(ratings) < 2000),  -- {melody, rhythm, completion, overall: 1..5, note}
  auto jsonb check (auto is null or pg_column_size(auto) < 4000),                                       -- the app's estimate, if any
  created_at timestamptz not null default now(),
  unique (take_ref, rater)
);
alter table public.zema_ratings enable row level security;
drop policy if exists "raters and admin read ratings" on public.zema_ratings;
create policy "raters and admin read ratings" on public.zema_ratings for select to authenticated using (rater = auth.uid() or public.is_admin());
drop policy if exists "priests rate" on public.zema_ratings;
create policy "priests rate" on public.zema_ratings for insert to authenticated with check (rater = auth.uid() and public.is_priest());
revoke update, delete on public.zema_ratings from anon, authenticated;
grant select, insert on public.zema_ratings to authenticated;
grant usage on sequence public.zema_ratings_id_seq to authenticated;

revoke execute on function public.link_video_lesson(text, jsonb, text), public.unlink_video_lesson(text), public.request_lesson(text, text), public.lesson_request_counts(), public.report_video(text, text, text, text) from public, anon;
grant execute on function public.link_video_lesson(text, jsonb, text), public.unlink_video_lesson(text), public.request_lesson(text, text), public.lesson_request_counts(), public.report_video(text, text, text, text) to authenticated;
