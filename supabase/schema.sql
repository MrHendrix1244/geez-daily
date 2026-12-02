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

-- 9. Profiles, private messages, priests and students, classes, lessons (existing projects: run update-5-social.sql).

-- ========== PROFILES ==========
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 60),
  role text not null default 'student' check (role in ('student','priest')),
  verified boolean not null default false,
  bio text not null default '' check (char_length(bio) <= 300),
  avatar_url text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles visible to members" on public.profiles;
create policy "profiles visible to members" on public.profiles for select to authenticated using (public.is_member());
drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "edit own profile" on public.profiles;
create policy "edit own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- Only an admin can mark a priest as verified.
create or replace function public.guard_verified() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  if tg_op = 'INSERT' then
    if new.verified and not public.is_admin() then new.verified := false; end if;
  elsif new.verified is distinct from old.verified and not public.is_admin() then
    new.verified := old.verified;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_verified on public.profiles;
create trigger profiles_guard_verified before insert or update on public.profiles for each row execute function public.guard_verified();
create or replace function public.set_verified(person uuid, value boolean) returns void language plpgsql security definer set search_path = public
as $$ begin
  if not public.is_admin() then raise exception 'only admins can verify priests'; end if;
  update public.profiles set verified = value where id = person;
end $$;

-- ========== BLOCKING ==========
create table if not exists public.blocks (
  blocker uuid not null references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
alter table public.blocks enable row level security;
drop policy if exists "own blocks" on public.blocks;
create policy "own blocks" on public.blocks for all to authenticated using (blocker = auth.uid()) with check (blocker = auth.uid());
create or replace function public.blocked_between(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a)) $$;

-- ========== CLASSES (needed by conversations) ==========
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  priest_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);
create table if not exists public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references auth.users(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (class_id, student_id)
);

-- ========== CONVERSATIONS ==========
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('dm','class')),
  class_id uuid unique references public.classes(id) on delete cascade,
  dm_key text unique,
  created_at timestamptz not null default now()
);
create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_read_at timestamptz not null default '1970-01-01',
  primary key (conversation_id, user_id)
);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','voice','photo','lesson','call')),
  body text not null default '' check (char_length(body) <= 2000),
  media_url text,
  dur integer,
  meta jsonb,
  created_at timestamptz not null default now()
);
create index if not exists messages_conv_time on public.messages (conversation_id, created_at);
create table if not exists public.reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  primary key (message_id, user_id)
);
create or replace function public.in_conversation(c uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from conversation_members where conversation_id = c and user_id = auth.uid()) $$;
create or replace function public.dm_blocked(c uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from conversations v join conversation_members m on m.conversation_id = v.id
                     where v.id = c and v.kind = 'dm' and m.user_id <> auth.uid() and public.blocked_between(auth.uid(), m.user_id)) $$;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.reactions enable row level security;
drop policy if exists "see own conversations" on public.conversations;
create policy "see own conversations" on public.conversations for select to authenticated using (public.in_conversation(id));
drop policy if exists "see members of own conversations" on public.conversation_members;
create policy "see members of own conversations" on public.conversation_members for select to authenticated using (public.in_conversation(conversation_id));
drop policy if exists "mark own reading" on public.conversation_members;
create policy "mark own reading" on public.conversation_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "read messages in own conversations" on public.messages;
create policy "read messages in own conversations" on public.messages for select to authenticated using (public.in_conversation(conversation_id));
drop policy if exists "send in own conversations" on public.messages;
create policy "send in own conversations" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.in_conversation(conversation_id) and not public.dm_blocked(conversation_id));
drop policy if exists "unsend own messages" on public.messages;
create policy "unsend own messages" on public.messages for delete to authenticated using (sender_id = auth.uid());
drop policy if exists "see reactions in own conversations" on public.reactions;
create policy "see reactions in own conversations" on public.reactions for select to authenticated
  using (exists (select 1 from messages m where m.id = message_id and public.in_conversation(m.conversation_id)));
drop policy if exists "react in own conversations" on public.reactions;
create policy "react in own conversations" on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from messages m where m.id = message_id and public.in_conversation(m.conversation_id)));
drop policy if exists "change own reaction" on public.reactions;
create policy "change own reaction" on public.reactions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "remove own reaction" on public.reactions;
create policy "remove own reaction" on public.reactions for delete to authenticated using (user_id = auth.uid());

-- Start (or reopen) a private conversation with one person.
create or replace function public.start_dm(other uuid) returns uuid language plpgsql security definer set search_path = public
as $$ declare k text; c uuid; begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if other = auth.uid() then raise exception 'cannot message yourself'; end if;
  if not exists (select 1 from profiles where id = other) then raise exception 'no such person'; end if;
  if public.blocked_between(auth.uid(), other) then raise exception 'blocked'; end if;
  k := least(auth.uid()::text, other::text) || ':' || greatest(auth.uid()::text, other::text);
  insert into conversations(kind, dm_key) values ('dm', k) on conflict (dm_key) do nothing;
  select id into c from conversations where dm_key = k;
  insert into conversation_members(conversation_id, user_id) values (c, auth.uid()), (c, other) on conflict do nothing;
  return c;
end $$;

-- ========== PRIESTS AND STUDENTS ==========
create table if not exists public.teach (
  student_id uuid not null references auth.users(id) on delete cascade,
  priest_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (student_id, priest_id)
);
alter table public.teach enable row level security;
drop policy if exists "see own teaching links" on public.teach;
create policy "see own teaching links" on public.teach for select to authenticated using (auth.uid() in (student_id, priest_id));
drop policy if exists "students request priests" on public.teach;
create policy "students request priests" on public.teach for insert to authenticated
  with check (student_id = auth.uid() and priest_id <> auth.uid() and status = 'pending'
              and exists (select 1 from profiles p where p.id = priest_id and p.role = 'priest')
              and not public.blocked_between(student_id, priest_id));
drop policy if exists "priests answer requests" on public.teach;
create policy "priests answer requests" on public.teach for update to authenticated using (priest_id = auth.uid()) with check (priest_id = auth.uid());
drop policy if exists "either side can end it" on public.teach;
create policy "either side can end it" on public.teach for delete to authenticated using (auth.uid() in (student_id, priest_id));
create or replace function public.teaches(p uuid, s uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from teach where priest_id = p and student_id = s and status = 'accepted') $$;

create or replace function public.is_class_priest(c uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from classes where id = c and priest_id = auth.uid()) $$;
create or replace function public.in_class(c uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from class_members where class_id = c and student_id = auth.uid()) $$;
alter table public.classes enable row level security;
alter table public.class_members enable row level security;
drop policy if exists "see own classes" on public.classes;
create policy "see own classes" on public.classes for select to authenticated using (priest_id = auth.uid() or public.in_class(id));
drop policy if exists "priests create classes" on public.classes;
create policy "priests create classes" on public.classes for insert to authenticated
  with check (priest_id = auth.uid() and exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'priest'));
drop policy if exists "priests manage classes" on public.classes;
create policy "priests manage classes" on public.classes for update to authenticated using (priest_id = auth.uid()) with check (priest_id = auth.uid());
drop policy if exists "priests delete classes" on public.classes;
create policy "priests delete classes" on public.classes for delete to authenticated using (priest_id = auth.uid());
drop policy if exists "see classmates" on public.class_members;
create policy "see classmates" on public.class_members for select to authenticated using (public.is_class_priest(class_id) or public.in_class(class_id));
drop policy if exists "priests add own students" on public.class_members;
create policy "priests add own students" on public.class_members for insert to authenticated
  with check (public.is_class_priest(class_id) and public.teaches(auth.uid(), student_id));
drop policy if exists "priest removes or student leaves" on public.class_members;
create policy "priest removes or student leaves" on public.class_members for delete to authenticated using (public.is_class_priest(class_id) or student_id = auth.uid());

-- Each class has its own group chat; membership follows the class automatically.
create or replace function public.class_chat_sync() returns trigger language plpgsql security definer set search_path = public
as $$ declare c uuid; begin
  if tg_table_name = 'classes' then
    insert into conversations(kind, class_id) values ('class', new.id) on conflict (class_id) do nothing;
    select id into c from conversations where class_id = new.id;
    insert into conversation_members(conversation_id, user_id) values (c, new.priest_id) on conflict do nothing;
    return new;
  elsif tg_op = 'INSERT' then
    select id into c from conversations where class_id = new.class_id;
    insert into conversation_members(conversation_id, user_id) values (c, new.student_id) on conflict do nothing;
    return new;
  else
    select id into c from conversations where class_id = old.class_id;
    delete from conversation_members where conversation_id = c and user_id = old.student_id;
    return old;
  end if;
end $$;
drop trigger if exists classes_chat on public.classes;
create trigger classes_chat after insert on public.classes for each row execute function public.class_chat_sync();
drop trigger if exists class_members_chat on public.class_members;
create trigger class_members_chat after insert or delete on public.class_members for each row execute function public.class_chat_sync();
-- When a priest stops teaching a student, the student also leaves that priest's classes.
create or replace function public.teach_end_cleanup() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  if tg_op = 'DELETE' or new.status <> 'accepted' then
    delete from class_members cm using classes c where cm.class_id = c.id and c.priest_id = coalesce(old.priest_id, new.priest_id) and cm.student_id = coalesce(old.student_id, new.student_id);
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists teach_cleanup on public.teach;
create trigger teach_cleanup after update or delete on public.teach for each row execute function public.teach_end_cleanup();

-- ========== LESSONS, ATTEMPTS, FEEDBACK ==========
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  priest_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 2000),
  audio_url text not null,
  contour jsonb,
  dur numeric,
  created_at timestamptz not null default now()
);
create table if not exists public.lesson_targets (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  student_id uuid references auth.users(id) on delete cascade,
  class_id uuid references public.classes(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((student_id is null) <> (class_id is null))
);
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  student_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  audio_url text not null,
  score jsonb,
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  priest_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 2000),
  audio_url text,
  dur integer,
  stars integer check (stars between 0 and 5),
  created_at timestamptz not null default now()
);
create or replace function public.lesson_priest(l uuid) returns uuid language sql stable security definer set search_path = public
as $$ select priest_id from lessons where id = l $$;
create or replace function public.can_see_lesson(l uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from lessons where id = l and priest_id = auth.uid())
          or exists (select 1 from lesson_targets t where t.lesson_id = l and (t.student_id = auth.uid()
                     or exists (select 1 from class_members cm where cm.class_id = t.class_id and cm.student_id = auth.uid()))) $$;
alter table public.lessons enable row level security;
alter table public.lesson_targets enable row level security;
alter table public.attempts enable row level security;
alter table public.feedback enable row level security;
drop policy if exists "see assigned lessons" on public.lessons;
create policy "see assigned lessons" on public.lessons for select to authenticated using (priest_id = auth.uid() or public.can_see_lesson(id));
drop policy if exists "priests create lessons" on public.lessons;
create policy "priests create lessons" on public.lessons for insert to authenticated
  with check (priest_id = auth.uid() and exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'priest'));
drop policy if exists "priests edit lessons" on public.lessons;
create policy "priests edit lessons" on public.lessons for update to authenticated using (priest_id = auth.uid()) with check (priest_id = auth.uid());
drop policy if exists "priests delete lessons" on public.lessons;
create policy "priests delete lessons" on public.lessons for delete to authenticated using (priest_id = auth.uid());
drop policy if exists "see own lesson targets" on public.lesson_targets;
create policy "see own lesson targets" on public.lesson_targets for select to authenticated using (public.lesson_priest(lesson_id) = auth.uid() or student_id = auth.uid() or public.in_class(class_id));
drop policy if exists "priests assign to own students" on public.lesson_targets;
create policy "priests assign to own students" on public.lesson_targets for insert to authenticated
  with check (public.lesson_priest(lesson_id) = auth.uid() and (public.teaches(auth.uid(), student_id) or public.is_class_priest(class_id)));
drop policy if exists "priests unassign" on public.lesson_targets;
create policy "priests unassign" on public.lesson_targets for delete to authenticated using (public.lesson_priest(lesson_id) = auth.uid());
drop policy if exists "student and priest see attempts" on public.attempts;
create policy "student and priest see attempts" on public.attempts for select to authenticated using (student_id = auth.uid() or public.lesson_priest(lesson_id) = auth.uid());
drop policy if exists "students send attempts" on public.attempts;
create policy "students send attempts" on public.attempts for insert to authenticated with check (student_id = auth.uid() and public.can_see_lesson(lesson_id));
drop policy if exists "students delete own attempts" on public.attempts;
create policy "students delete own attempts" on public.attempts for delete to authenticated using (student_id = auth.uid());
create or replace function public.attempt_parties(a uuid) returns table(student uuid, priest uuid) language sql stable security definer set search_path = public
as $$ select at.student_id, l.priest_id from attempts at join lessons l on l.id = at.lesson_id where at.id = a $$;
drop policy if exists "student and priest see feedback" on public.feedback;
create policy "student and priest see feedback" on public.feedback for select to authenticated
  using (priest_id = auth.uid() or exists (select 1 from public.attempt_parties(attempt_id) p where p.student = auth.uid()));
drop policy if exists "priests give feedback" on public.feedback;
create policy "priests give feedback" on public.feedback for insert to authenticated
  with check (priest_id = auth.uid() and exists (select 1 from public.attempt_parties(attempt_id) p where p.priest = auth.uid()));
drop policy if exists "priests delete own feedback" on public.feedback;
create policy "priests delete own feedback" on public.feedback for delete to authenticated using (priest_id = auth.uid());

-- ========== PRIVATE FILES (voice messages, photos, lessons, attempts, feedback, profile photos) ==========
insert into storage.buckets (id, name, public, file_size_limit)
values ('private', 'private', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;
create or replace function public.can_read_private(path text) returns boolean language sql stable security definer set search_path = public
as $$ select (storage.foldername(path))[1] = auth.uid()::text
  or exists (select 1 from profiles where avatar_url = 'sbp:' || path and public.is_member())
  or exists (select 1 from messages m where m.media_url = 'sbp:' || path and public.in_conversation(m.conversation_id))
  or exists (select 1 from lessons l where l.audio_url = 'sbp:' || path and public.can_see_lesson(l.id))
  or exists (select 1 from attempts a where a.audio_url = 'sbp:' || path and (a.student_id = auth.uid() or public.lesson_priest(a.lesson_id) = auth.uid()))
  or exists (select 1 from feedback f join attempts a on a.id = f.attempt_id where f.audio_url = 'sbp:' || path and (f.priest_id = auth.uid() or a.student_id = auth.uid())) $$;
drop policy if exists "read private files you may see" on storage.objects;
create policy "read private files you may see" on storage.objects for select to authenticated using (bucket_id = 'private' and public.can_read_private(name));
drop policy if exists "upload private files to own folder" on storage.objects;
create policy "upload private files to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'private' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "remove own private files" on storage.objects;
create policy "remove own private files" on storage.objects for delete to authenticated using (bucket_id = 'private' and (storage.foldername(name))[1] = auth.uid()::text);

-- ========== ACCESS AND LIVE UPDATES ==========
grant select, insert, update on public.profiles to authenticated;
grant select, insert, delete on public.blocks to authenticated;
grant select on public.conversations to authenticated;
grant select, update on public.conversation_members to authenticated;
grant select, insert, delete on public.messages to authenticated;
grant select, insert, update, delete on public.reactions to authenticated;
grant select, insert, delete on public.teach to authenticated;
grant update (status, updated_at) on public.teach to authenticated;  -- priests can only change the status, not who is involved
grant select, insert, update, delete on public.classes to authenticated;
grant select, insert, delete on public.class_members to authenticated;
grant select, insert, update, delete on public.lessons to authenticated;
grant select, insert, delete on public.lesson_targets to authenticated;
grant select, insert, delete on public.attempts to authenticated;
grant select, insert, delete on public.feedback to authenticated;
revoke all on public.profiles, public.blocks, public.conversations, public.conversation_members, public.messages, public.reactions,
  public.teach, public.classes, public.class_members, public.lessons, public.lesson_targets, public.attempts, public.feedback from anon;
revoke execute on function public.start_dm(uuid) from public, anon;
grant execute on function public.start_dm(uuid) to authenticated;
revoke execute on function public.set_verified(uuid, boolean) from public, anon;
grant execute on function public.set_verified(uuid, boolean) to authenticated;
do $$ declare t text; begin
  foreach t in array array['messages','conversation_members','reactions','teach','class_members','lesson_targets','attempts','feedback','profiles'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t); exception when duplicate_object then null; end;
  end loop;
end $$;

-- Video collector (update 7)
grant usage on schema public to service_role;
grant select, insert, update on public.docs to service_role;
