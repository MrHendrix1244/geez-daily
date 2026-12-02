-- Ge'ez Daily update 12: chant texts with line timings, class codes and lesson due dates.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-5 and update-11 first.
--
-- 1. zema_texts: the words of a known zema, line by line, with the time each line starts and ends in the recording.
--    Priests and the admin write drafts. Only a VERIFIED priest or the admin can publish, and publishing records
--    who reviewed it. Everyone sees published texts; drafts are visible only to priests and the admin.
--    The app never fills these in by itself.
-- 2. Class codes: a priest shares a 6-letter code; a student who enters it joins the class (and becomes the priest's
--    student). Under-18s can only join classes of verified priests.
-- 3. Due dates on assigned lessons.

-- ========== 1. CHANT TEXTS ==========
create table if not exists public.zema_texts (
  item_key text primary key check (char_length(item_key) between 3 and 400),   -- the recording's address
  cat text not null default '' check (char_length(cat) <= 40),
  title text not null default '' check (char_length(title) <= 300),
  lines jsonb not null default '[]'::jsonb check (jsonb_typeof(lines) = 'array' and pg_column_size(lines) < 60000), -- [{t0, t1, g, en}]
  source text not null default '' check (char_length(source) <= 500),          -- where the words come from (book, page)
  status text not null default 'draft' check (status in ('draft','published')),
  author uuid default auth.uid() references auth.users(id) on delete set null,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.zema_texts enable row level security;
create or replace function public.is_priest(verified_only boolean default false) returns boolean language sql stable security definer set search_path = public
as $$ select public.is_admin() or exists (select 1 from profiles where id = auth.uid() and role = 'priest' and (verified or not verified_only)) $$;
drop policy if exists "read published or as editor" on public.zema_texts;
create policy "read published or as editor" on public.zema_texts for select to authenticated using (status = 'published' or public.is_priest());
drop policy if exists "priests write texts" on public.zema_texts;
create policy "priests write texts" on public.zema_texts for insert to authenticated with check (public.is_priest());
drop policy if exists "priests edit texts" on public.zema_texts;
create policy "priests edit texts" on public.zema_texts for update to authenticated using (public.is_priest()) with check (public.is_priest());
drop policy if exists "admins delete texts" on public.zema_texts;
create policy "admins delete texts" on public.zema_texts for delete to authenticated using (public.is_admin() or (author = auth.uid() and status = 'draft'));
revoke all on public.zema_texts from anon;
grant select, insert, update, delete on public.zema_texts to authenticated;

-- publishing needs a verified priest or the admin; any edit to a published text sends it back to draft
-- unless the editor may publish
create or replace function public.zema_texts_guard() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  new.updated_at := now();
  if tg_op = 'INSERT' then new.author := auth.uid(); end if;
  if new.status = 'published' then
    if not public.is_priest(true) then new.status := 'draft'; new.reviewed_by := null; new.reviewed_at := null;
    elsif tg_op = 'INSERT' or old.status <> 'published' or new.lines is distinct from old.lines then new.reviewed_by := auth.uid(); new.reviewed_at := now(); end if;
  else new.reviewed_by := null; new.reviewed_at := null; end if;
  return new;
end $$;
drop trigger if exists zema_texts_guard on public.zema_texts;
create trigger zema_texts_guard before insert or update on public.zema_texts for each row execute function public.zema_texts_guard();

-- names for "reviewed by" without exposing other profile rows
create or replace function public.zema_text_reviewer(k text) returns text language sql stable security definer set search_path = public
as $$ select p.display_name from zema_texts z join profiles p on p.id = z.reviewed_by where z.item_key = k and z.status = 'published' $$;

-- ========== 2. CLASS CODES ==========
alter table public.classes add column if not exists join_code text unique;
create or replace function public.new_class_code() returns text language sql volatile as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6) $$;
update public.classes set join_code = public.new_class_code() where join_code is null;
create or replace function public.classes_code() returns trigger language plpgsql as $$ begin
  if new.join_code is null then new.join_code := public.new_class_code(); end if; return new; end $$;
drop trigger if exists classes_code on public.classes;
create trigger classes_code before insert on public.classes for each row execute function public.classes_code();

create or replace function public.join_class(code text) returns uuid language plpgsql security definer set search_path = public
as $$ declare c classes; ok_priest boolean; begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from profiles where id = auth.uid()) then raise exception 'create your profile first'; end if;
  select * into c from classes where join_code = upper(btrim(code));
  if not found then raise exception 'no class with that code'; end if;
  if c.priest_id = auth.uid() then raise exception 'this is your own class'; end if;
  if public.blocked_between(auth.uid(), c.priest_id) then raise exception 'no class with that code'; end if;
  select verified into ok_priest from profiles where id = c.priest_id;
  if public.is_minor(auth.uid()) and not coalesce(ok_priest, false) then raise exception 'under 18: you can join only a verified priest''s class'; end if;
  if (select count(*) from class_members where student_id = auth.uid() and added_at > now() - interval '1 day') >= 10 then raise exception 'too many classes today'; end if;
  insert into teach(student_id, priest_id, status) values (auth.uid(), c.priest_id, 'accepted')
    on conflict (student_id, priest_id) do update set status = 'accepted', updated_at = now() where teach.status <> 'declined';
  if not public.teaches(c.priest_id, auth.uid()) then raise exception 'the priest declined an earlier request; ask them directly'; end if;
  insert into class_members(class_id, student_id) values (c.id, auth.uid()) on conflict do nothing;
  return c.id;
end $$;
create or replace function public.reset_class_code(c uuid) returns text language plpgsql security definer set search_path = public
as $$ declare k text := public.new_class_code(); begin
  update classes set join_code = k where id = c and priest_id = auth.uid(); if not found then raise exception 'not your class'; end if; return k; end $$;
revoke execute on function public.join_class(text), public.reset_class_code(uuid), public.zema_text_reviewer(text), public.is_priest(boolean) from public, anon;
grant execute on function public.join_class(text), public.reset_class_code(uuid), public.zema_text_reviewer(text), public.is_priest(boolean) to authenticated;

-- ========== 3. DUE DATES ==========
alter table public.lesson_targets add column if not exists due_at timestamptz;
