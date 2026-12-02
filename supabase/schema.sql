-- Ge'ez Daily: database setup for Supabase.
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- BEFORE running, change the two codes on the lines marked CHANGE ME.
-- Safe to run again: it only creates what is missing and updates the codes.

-- 1. Group membership: only people who enter the join code can see anything.
create table if not exists public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member','admin')),
  joined_at timestamptz not null default now()
);
create table if not exists public.app_config (key text primary key, value text not null);
insert into public.app_config(key, value) values
  ('join_code',  'CHANGE-ME-parish-code'),   -- CHANGE ME: give this to your priest and classmates
  ('admin_code', 'CHANGE-ME-admin-code')     -- CHANGE ME: keep this one to yourself (you become admin)
on conflict (key) do update set value = excluded.value;
alter table public.members enable row level security;
alter table public.app_config enable row level security;   -- no policies: nobody can read the codes from the app

create or replace function public.is_member() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.members where user_id = auth.uid()) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.members where user_id = auth.uid() and role = 'admin') $$;

create or replace function public.join_group(code text) returns text language plpgsql security definer set search_path = public
as $$
declare r text;
begin
  if auth.uid() is null then return 'not_signed_in'; end if;
  if code = (select value from app_config where key = 'admin_code') then r := 'admin';
  elsif code = (select value from app_config where key = 'join_code') then r := 'member';
  else return 'wrong_code'; end if;
  insert into members(user_id, role) values (auth.uid(), r)
    on conflict (user_id) do update set role = case when members.role = 'admin' then 'admin' else excluded.role end;
  return r;
end $$;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.is_member() to authenticated;
drop policy if exists "members see members" on public.members;
create policy "members see members" on public.members for select to authenticated using (public.is_member());
drop policy if exists "leave group" on public.members;
create policy "leave group" on public.members for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- 2. Documents: chant library, recordings, people, messages, submissions, reviews.
--    col = collection path, e.g. 'people', 'msgs', 'subs/<user id>/audio'.
create table if not exists public.docs (
  col text not null,
  id text not null,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
create index if not exists docs_col_idx on public.docs (col, updated_at desc);
alter table public.docs enable row level security;

-- Who may write where. Personal collections (people, msgs, subs, revs) are one document per person,
-- whose id must be the writer's own user id, so nobody can post in someone else's name.
create or replace function public.can_write(c text, i text) returns boolean language sql stable
as $$
  select case
    when c in ('people','msgs','subs','revs') then i = auth.uid()::text
    when c ~ '^(subs|revs)/[^/]+/audio$' then split_part(c, '/', 2) = auth.uid()::text
    when c in ('lines','recs','audio','videos') then true
    else false end
$$;

drop policy if exists "members read" on public.docs;
create policy "members read" on public.docs for select to authenticated using (public.is_member());
drop policy if exists "members create" on public.docs;
create policy "members create" on public.docs for insert to authenticated
  with check (public.is_member() and owner = auth.uid() and public.can_write(col, id));
drop policy if exists "owners update" on public.docs;
create policy "owners update" on public.docs for update to authenticated
  using (public.is_member() and (owner = auth.uid() or public.is_admin()))
  with check (public.can_write(col, id) or public.is_admin());
drop policy if exists "owners delete" on public.docs;
create policy "owners delete" on public.docs for delete to authenticated
  using (public.is_member() and (owner = auth.uid() or public.is_admin()));

create or replace function public.touch() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before update on public.docs for each row execute function public.touch();

-- Live updates (new messages, reviews) for open apps.
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 3. Recordings: a private storage bucket. Members can listen; each person uploads into their own folder.
insert into storage.buckets (id, name, public, file_size_limit)
values ('audio', 'audio', false, 26214400)          -- 25 MB per recording
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
drop policy if exists "members listen" on storage.objects;
create policy "members listen" on storage.objects for select to authenticated
  using (bucket_id = 'audio' and public.is_member());
drop policy if exists "members upload own folder" on storage.objects;
create policy "members upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'audio' and public.is_member() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "owners remove recordings" on storage.objects;
create policy "owners remove recordings" on storage.objects for delete to authenticated
  using (bucket_id = 'audio' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 4. Account deletion (required by the App Store): removes the user and, by cascade, their membership and documents.
--    The app deletes the user's recording files through the Storage API first (Supabase does not allow deleting them from SQL).
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, auth
as $$ begin
  delete from auth.users where id = auth.uid();
end $$;
grant execute on function public.delete_my_account() to authenticated;

-- 5. Table access for signed-in users (newer Supabase projects do not grant this automatically).
--    The row-level security rules above still decide which rows each person may see or change.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant select, delete on public.members to authenticated;
revoke all on public.app_config from anon, authenticated;
revoke execute on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
-- Ge'ez Daily: database setup for Supabase.
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- BEFORE running, change the two codes on the lines marked CHANGE ME.
-- Safe to run again: it only creates what is missing and updates the codes.

-- 1. Group membership: only people who enter the join code can see anything.
create table if not exists public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member','admin')),
  joined_at timestamptz not null default now()
);
create table if not exists public.app_config (key text primary key, value text not null);
insert into public.app_config(key, value) values
  ('join_code',  'CHANGE-ME-parish-code'),   -- CHANGE ME: give this to your priest and classmates
  ('admin_code', 'CHANGE-ME-admin-code')     -- CHANGE ME: keep this one to yourself (you become admin)
on conflict (key) do update set value = excluded.value;
alter table public.members enable row level security;
alter table public.app_config enable row level security;   -- no policies: nobody can read the codes from the app

create or replace function public.is_member() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.members where user_id = auth.uid()) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.members where user_id = auth.uid() and role = 'admin') $$;

create or replace function public.join_group(code text) returns text language plpgsql security definer set search_path = public
as $$
declare r text;
begin
  if auth.uid() is null then return 'not_signed_in'; end if;
  if code = (select value from app_config where key = 'admin_code') then r := 'admin';
  elsif code = (select value from app_config where key = 'join_code') then r := 'member';
  else return 'wrong_code'; end if;
  insert into members(user_id, role) values (auth.uid(), r)
    on conflict (user_id) do update set role = case when members.role = 'admin' then 'admin' else excluded.role end;
  return r;
end $$;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.is_member() to authenticated;
drop policy if exists "members see members" on public.members;
create policy "members see members" on public.members for select to authenticated using (public.is_member());
drop policy if exists "leave group" on public.members;
create policy "leave group" on public.members for delete to authenticated using (user_id = auth.uid() or public.is_admin());

-- 2. Documents: chant library, recordings, people, messages, submissions, reviews.
--    col = collection path, e.g. 'people', 'msgs', 'subs/<user id>/audio'.
create table if not exists public.docs (
  col text not null,
  id text not null,
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
create index if not exists docs_col_idx on public.docs (col, updated_at desc);
alter table public.docs enable row level security;

-- Who may write where. Personal collections (people, msgs, subs, revs) are one document per person,
-- whose id must be the writer's own user id, so nobody can post in someone else's name.
create or replace function public.can_write(c text, i text) returns boolean language sql stable
as $$
  select case
    when c in ('people','msgs','subs','revs') then i = auth.uid()::text
    when c ~ '^(subs|revs)/[^/]+/audio$' then split_part(c, '/', 2) = auth.uid()::text
    when c in ('lines','recs','audio','videos') then true
    else false end
$$;

drop policy if exists "members read" on public.docs;
create policy "members read" on public.docs for select to authenticated using (public.is_member());
drop policy if exists "members create" on public.docs;
create policy "members create" on public.docs for insert to authenticated
  with check (public.is_member() and owner = auth.uid() and public.can_write(col, id));
drop policy if exists "owners update" on public.docs;
create policy "owners update" on public.docs for update to authenticated
  using (public.is_member() and (owner = auth.uid() or public.is_admin()))
  with check (public.can_write(col, id) or public.is_admin());
drop policy if exists "owners delete" on public.docs;
create policy "owners delete" on public.docs for delete to authenticated
  using (public.is_member() and (owner = auth.uid() or public.is_admin()));

create or replace function public.touch() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before update on public.docs for each row execute function public.touch();

-- Live updates (new messages, reviews) for open apps.
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 3. Recordings: a private storage bucket. Members can listen; each person uploads into their own folder.
insert into storage.buckets (id, name, public, file_size_limit)
values ('audio', 'audio', false, 26214400)          -- 25 MB per recording
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
drop policy if exists "members listen" on storage.objects;
create policy "members listen" on storage.objects for select to authenticated
  using (bucket_id = 'audio' and public.is_member());
drop policy if exists "members upload own folder" on storage.objects;
create policy "members upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'audio' and public.is_member() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "owners remove recordings" on storage.objects;
create policy "owners remove recordings" on storage.objects for delete to authenticated
  using (bucket_id = 'audio' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 4. Account deletion (required by the App Store): removes the user and, by cascade, their membership and documents.
--    The app deletes the user's recording files through the Storage API first (Supabase does not allow deleting them from SQL).
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, auth
as $$ begin
  delete from auth.users where id = auth.uid();
end $$;
grant execute on function public.delete_my_account() to authenticated;

-- 5. Table access for signed-in users (newer Supabase projects do not grant this automatically).
--    The row-level security rules above still decide which rows each person may see or change.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant select, delete on public.members to authenticated;
revoke all on public.app_config from anon, authenticated;
revoke execute on function public.join_group(text) from public, anon;
grant execute on function public.join_group(text) to authenticated;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 6. Photos and videos (existing projects: run update-2-videos-photos.sql instead).
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
drop policy if exists "members view media" on storage.objects;
create policy "members view media" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.is_member());
drop policy if exists "members upload media to own folder" on storage.objects;
create policy "members upload media to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_member() and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "owners remove media" on storage.objects;
create policy "owners remove media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- 7. Automatic video feed (existing projects: run update-3-video-feed.sql instead).

-- Videos found automatically by the collector belong to no person (only admins can remove them).
alter table public.docs alter column owner drop not null;

-- 'config' holds the admin's hidden-video and blocked-channel lists: only admins may write it.
create or replace function public.can_write(c text, i text) returns boolean language sql stable
as $$
  select case
    when c in ('people','msgs','subs','revs') then i = auth.uid()::text
    when c ~ '^(subs|revs)/[^/]+/audio$' then split_part(c, '/', 2) = auth.uid()::text
    when c in ('lines','recs','audio','videos') then true
    when c = 'config' then public.is_admin()
    else false end
$$;

-- 8. Open membership (existing projects: run update-4-open-membership.sql).

-- 1. Everyone who already has an account becomes a member.
insert into public.members(user_id, role) select id, 'member' from auth.users on conflict (user_id) do nothing;

-- 2. New accounts become members automatically.
create or replace function public.auto_member() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  insert into public.members(user_id, role) values (new.id, 'member') on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created_member on auth.users;
create trigger on_auth_user_created_member after insert on auth.users for each row execute function public.auto_member();

-- 3. Safety net used by the app if a signed-in person is somehow not a member yet.
create or replace function public.join_open() returns text language plpgsql security definer set search_path = public
as $$ begin
  if auth.uid() is null then return 'not_signed_in'; end if;
  insert into members(user_id, role) values (auth.uid(), 'member') on conflict (user_id) do nothing;
  return (select role from members where user_id = auth.uid());
end $$;
revoke execute on function public.join_open() from public, anon;
grant execute on function public.join_open() to authenticated;
