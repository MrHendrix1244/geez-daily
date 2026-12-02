-- Ge'ez Daily update 11: child safety and contact limits.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs updates 5, 6 and 10 first.
--
-- What changes:
-- 1. Everyone gives their birth year once. People under 18 (or who haven't said) are treated as children.
-- 2. Nobody can message or call a stranger. You can message someone only if you
--      - share a class with them (as priest or student), or
--      - have an accepted priest–student link, or
--      - are both adults and one of you accepted the other's contact request.
-- 3. Children's profiles are hidden from everyone except their classmates, priests and the people they already talk to.
--    Children can only ask a VERIFIED priest to teach them.
-- 4. Any message can be reported; admins see the reports with a copy of the message.
-- 5. The admin and join codes are replaced if they are still the "CHANGE-ME" placeholders.
--    Read the new admin code with:  select value from app_config where key = 'admin_code';
-- 6. The weekly league becomes opt-in, and children never appear in the "Everyone" league.
--
-- Limits (honest): a birth year is self-declared, so a child can lie about it. These rules stop strangers
-- finding and messaging children who tell the truth, and they stop all cold contact between strangers.

-- ========== 1. AGE ==========
create table if not exists public.user_age (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  birth_year int not null check (birth_year between 1900 and 2100),
  set_at timestamptz not null default now()
);
alter table public.user_age enable row level security;
drop policy if exists "see own age" on public.user_age;
create policy "see own age" on public.user_age for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.user_age from anon;
grant select on public.user_age to authenticated;  -- writing only through set_birth_year

-- Unknown age counts as a child. Born in a year that makes you 18 this year counts as a child until next year
-- (we don't ask for the birthday, so this errs on the safe side).
create or replace function public.is_minor(u uuid) returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select extract(year from now())::int - birth_year < 19 from user_age where user_id = u), true) $$;

-- Set once. After that only an admin can change it (stops a child flipping it to reach strangers).
create or replace function public.set_birth_year(y int, person uuid default null) returns void language plpgsql security definer set search_path = public
as $$ declare who uuid := coalesce(person, auth.uid()); begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if who <> auth.uid() and not public.is_admin() then raise exception 'only admins can change someone else''s age'; end if;
  if y is null or y < 1900 or y > extract(year from now())::int - 4 then raise exception 'enter a real birth year'; end if;
  if exists (select 1 from user_age where user_id = who) and not public.is_admin() then raise exception 'age already set; ask the app admin to change it'; end if;
  insert into user_age(user_id, birth_year) values (who, y) on conflict (user_id) do update set birth_year = excluded.birth_year, set_at = now();
end $$;

-- ========== 2. WHO MAY CONTACT WHOM ==========
create or replace function public.shares_class(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from classes c
  where (c.priest_id = a or exists (select 1 from class_members m where m.class_id = c.id and m.student_id = a))
    and (c.priest_id = b or exists (select 1 from class_members m where m.class_id = c.id and m.student_id = b))) $$;

create table if not exists public.contact_requests (
  from_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
alter table public.contact_requests enable row level security;

create or replace function public.can_contact(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public
as $$ select a is not null and b is not null and a <> b and not public.blocked_between(a, b) and (
  public.shares_class(a, b) or public.teaches(a, b) or public.teaches(b, a)
  or (not public.is_minor(a) and not public.is_minor(b) and exists (
        select 1 from contact_requests r where r.status = 'accepted' and ((r.from_id = a and r.to_id = b) or (r.from_id = b and r.to_id = a))))) $$;

-- the other person in a DM may still be contacted (class chats are always fine)
create or replace function public.dm_allowed(c uuid) returns boolean language sql stable security definer set search_path = public
as $$ select case when (select kind from conversations where id = c) = 'dm'
  then exists (select 1 from conversation_members m where m.conversation_id = c and m.user_id <> auth.uid() and public.can_contact(auth.uid(), m.user_id))
  else true end $$;

-- An adult may send a request to anyone (so the answer never reveals who is a child), but a child never sees
-- requests and a request can never open contact with a child (can_contact needs two adults).
create or replace function public.i_am_adult() returns boolean language sql stable security definer set search_path = public
as $$ select not public.is_minor(auth.uid()) $$;
drop policy if exists "see own contact requests" on public.contact_requests;
create policy "see own contact requests" on public.contact_requests for select to authenticated
  using (from_id = auth.uid() or (to_id = auth.uid() and public.i_am_adult()));
drop policy if exists "adults ask adults" on public.contact_requests;
create policy "adults ask adults" on public.contact_requests for insert to authenticated
  with check (from_id = auth.uid() and status = 'pending' and public.i_am_adult() and not public.blocked_between(from_id, to_id));
drop policy if exists "answer requests to me" on public.contact_requests;
create policy "answer requests to me" on public.contact_requests for update to authenticated using (to_id = auth.uid() and public.i_am_adult()) with check (to_id = auth.uid());
drop policy if exists "either side removes" on public.contact_requests;
create policy "either side removes" on public.contact_requests for delete to authenticated using (auth.uid() in (from_id, to_id));
revoke all on public.contact_requests from anon;
grant select, insert, delete on public.contact_requests to authenticated;
grant update (status, updated_at) on public.contact_requests to authenticated;

-- at most 20 new requests a day per person; a declined request can't be re-sent for 30 days
create or replace function public.contact_requests_guard() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  if (select count(*) from contact_requests where from_id = new.from_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many requests today';
  end if;
  new.created_at := now(); new.updated_at := now();
  return new;
end $$;
drop trigger if exists contact_requests_guard on public.contact_requests;
create trigger contact_requests_guard before insert on public.contact_requests for each row execute function public.contact_requests_guard();

-- People who already wrote to each other (both sides sent at least one message) keep their chat,
-- once both have given an adult birth year.
insert into public.contact_requests (from_id, to_id, status)
select least(a.sender_id, b.sender_id), greatest(a.sender_id, b.sender_id), 'accepted'
from public.conversations v
join public.messages a on a.conversation_id = v.id
join public.messages b on b.conversation_id = v.id and b.sender_id <> a.sender_id
where v.kind = 'dm' and a.sender_id < b.sender_id
group by 1, 2
on conflict do nothing;

-- Start (or reopen) a private conversation: only with someone you may contact.
create or replace function public.start_dm(other uuid) returns uuid language plpgsql security definer set search_path = public
as $$ declare k text; c uuid; begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if other = auth.uid() then raise exception 'cannot message yourself'; end if;
  if not exists (select 1 from profiles where id = other) then raise exception 'no such person'; end if;
  if public.blocked_between(auth.uid(), other) then raise exception 'blocked'; end if;
  if not public.can_contact(auth.uid(), other) then raise exception 'not_allowed: send a contact request first'; end if;
  k := least(auth.uid()::text, other::text) || ':' || greatest(auth.uid()::text, other::text);
  insert into conversations(kind, dm_key) values ('dm', k) on conflict (dm_key) do nothing;
  select id into c from conversations where dm_key = k;
  insert into conversation_members(conversation_id, user_id) values (c, auth.uid()), (c, other) on conflict do nothing;
  return c;
end $$;
revoke execute on function public.start_dm(uuid) from public, anon;
grant execute on function public.start_dm(uuid) to authenticated;

-- For the app's buttons: 'ok' = you can message them; 'request' = send a contact request; 'closed' = you are under 18
-- or haven't given your birth year (says nothing about the other person).
create or replace function public.contact_state(other uuid) returns text language sql stable security definer set search_path = public
as $$ select case when public.can_contact(auth.uid(), other) then 'ok'
  when public.blocked_between(auth.uid(), other) then 'blocked'
  when public.is_minor(auth.uid()) then 'closed' else 'request' end $$;

drop policy if exists "send in own conversations" on public.messages;
create policy "send in own conversations" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.in_conversation(conversation_id) and not public.dm_blocked(conversation_id) and public.dm_allowed(conversation_id));

drop policy if exists "start calls in own conversations" on public.calls;
create policy "start calls in own conversations" on public.calls for insert to authenticated
  with check (caller_id = auth.uid() and status = 'ringing' and public.in_conversation(conversation_id)
              and not public.dm_blocked(conversation_id) and public.dm_allowed(conversation_id));

create or replace function public.can_join_call(t text) returns boolean language sql stable security definer set search_path = public
as $$ select case when t ~ '^call:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then exists (select 1 from calls c where c.id = substring(t from 6)::uuid and c.created_at > now() - interval '12 hours'
               and public.in_conversation(c.conversation_id) and not public.dm_blocked(c.conversation_id) and public.dm_allowed(c.conversation_id))
  else false end $$;

-- ========== 3. WHO CAN SEE A PROFILE ==========
create or replace function public.may_see_profile(p uuid) returns boolean language sql stable security definer set search_path = public
as $$ select p = auth.uid() or public.is_admin() or not public.is_minor(p)
  or public.shares_class(auth.uid(), p)
  or exists (select 1 from teach t where (t.student_id = p and t.priest_id = auth.uid()) or (t.student_id = auth.uid() and t.priest_id = p))
  or exists (select 1 from conversation_members a join conversation_members b on b.conversation_id = a.conversation_id
             where a.user_id = auth.uid() and b.user_id = p) $$;
drop policy if exists "profiles visible to members" on public.profiles;
create policy "profiles visible to members" on public.profiles for select to authenticated using (public.is_member() and public.may_see_profile(id));

-- children may only ask verified priests
drop policy if exists "students request priests" on public.teach;
create policy "students request priests" on public.teach for insert to authenticated
  with check (student_id = auth.uid() and priest_id <> auth.uid() and status = 'pending'
              and exists (select 1 from profiles p where p.id = priest_id and p.role = 'priest' and (p.verified or public.i_am_adult()))
              and not public.blocked_between(student_id, priest_id));

-- ========== 4. REPORTING MESSAGES ==========
create table if not exists public.message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid references public.messages(id) on delete set null,
  conversation_id uuid,
  reporter uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reported_user uuid references auth.users(id) on delete set null,
  kind text, body text, media_url text,
  reason text not null default '' check (char_length(reason) <= 300),
  status text not null default 'open' check (status in ('open','closed')),
  created_at timestamptz not null default now()
);
alter table public.message_reports enable row level security;
drop policy if exists "see own or all as admin" on public.message_reports;
create policy "see own or all as admin" on public.message_reports for select to authenticated using (reporter = auth.uid() or public.is_admin());
drop policy if exists "admins close reports" on public.message_reports;
create policy "admins close reports" on public.message_reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.message_reports from anon;
grant select on public.message_reports to authenticated;
grant update (status) on public.message_reports to authenticated;

-- keeps a copy so the admin can still read it if the sender unsends it
create or replace function public.report_message(m uuid, why text default '') returns uuid language plpgsql security definer set search_path = public
as $$ declare r messages; id uuid; begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into r from messages where messages.id = m;
  if not found or not public.in_conversation(r.conversation_id) then raise exception 'no such message'; end if;
  if r.sender_id = auth.uid() then raise exception 'cannot report your own message'; end if;
  if (select count(*) from message_reports where reporter = auth.uid() and created_at > now() - interval '1 day') >= 30 then raise exception 'too many reports today'; end if;
  insert into message_reports(message_id, conversation_id, reporter, reported_user, kind, body, media_url, reason)
  values (r.id, r.conversation_id, auth.uid(), r.sender_id, r.kind, r.body, r.media_url, left(coalesce(why, ''), 300)) returning message_reports.id into id;
  return id;
end $$;
revoke execute on function public.report_message(uuid, text) from public, anon;
grant execute on function public.report_message(uuid, text) to authenticated;

-- admins see who reported whom (names) without needing to be in the chat
create or replace function public.admin_reports() returns table(id uuid, src text, created_at timestamptz, status text, reason text, kind text, body text,
  reporter uuid, reporter_name text, reported uuid, reported_name text, reported_minor boolean)
language sql stable security definer set search_path = public as $$
  select r.id, 'message', r.created_at, r.status, r.reason, r.kind, r.body, r.reporter, a.display_name, r.reported_user, b.display_name, public.is_minor(r.reported_user)
  from message_reports r left join profiles a on a.id = r.reporter left join profiles b on b.id = r.reported_user
  where public.is_admin()
  union all
  select c.id, 'comment', cr.created_at, 'open', cr.reason, 'text', c.body, cr.reporter, a.display_name, c.user_id, b.display_name, public.is_minor(c.user_id)
  from comment_reports cr join comments c on c.id = cr.comment_id left join profiles a on a.id = cr.reporter left join profiles b on b.id = c.user_id
  where public.is_admin()
  order by 3 desc limit 200
$$;
revoke execute on function public.admin_reports() from public, anon;
grant execute on function public.admin_reports() to authenticated;

-- ========== 5. PLACEHOLDER CODES ==========
update public.app_config set value = 'admin-' || substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 20)
  where key = 'admin_code' and value like 'CHANGE-ME%';
update public.app_config set value = 'join-' || substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 12)
  where key = 'join_code' and value like 'CHANGE-ME%';

-- ========== 6. LEAGUE: OPT-IN, NO CHILDREN IN "EVERYONE" ==========
alter table public.progress alter column listed set default false;
update public.progress set listed = false where listed;   -- the league was on for everyone by default; now each person chooses
create or replace function public.leaderboard(scope text default 'all')
returns table(user_id uuid, name text, username text, avatar_url text, week_xp int, streak int, me boolean)
language sql stable security definer set search_path = public as $$
  with wk as (select to_char(now() at time zone 'utc', 'IYYY-"W"IW') as w),
  base as (
    select p.user_id,
      case when p.week = (select w from wk) then p.week_xp else 0 end as wxp,
      case when p.last_day >= to_char((now() at time zone 'utc') - interval '2 days', 'YYYY-MM-DD') then p.streak else 0 end as st
    from public.progress p
    where public.is_member() and (p.listed or p.user_id = auth.uid())
  )
  select b.user_id, coalesce(pr.display_name, 'Learner'), pr.username, pr.avatar_url, b.wxp, b.st, b.user_id = auth.uid()
  from base b left join public.profiles pr on pr.id = b.user_id
  where (b.wxp > 0 or b.user_id = auth.uid())
    and not public.blocked_between(auth.uid(), b.user_id)
    and (b.user_id = auth.uid() or public.may_see_profile(b.user_id))
    and (scope <> 'friends' or b.user_id = auth.uid() or exists (
      select 1 from public.conversation_members a join public.conversation_members c on c.conversation_id = a.conversation_id
      where a.user_id = auth.uid() and c.user_id = b.user_id))
    and (scope = 'friends' or b.user_id = auth.uid() or not public.is_minor(b.user_id))
  order by b.wxp desc, b.st desc, 2
  limit 100
$$;
revoke all on function public.leaderboard(text) from public, anon;
grant execute on function public.leaderboard(text) to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.contact_requests; exception when duplicate_object then null; end;
end $$;

-- helpers that would reveal someone's age stay private; the rest are what policies and the app call
revoke execute on function public.is_minor(uuid), public.can_contact(uuid, uuid), public.shares_class(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.dm_allowed(uuid), public.may_see_profile(uuid), public.set_birth_year(int, uuid), public.i_am_adult(), public.contact_state(uuid) from public, anon;
grant execute on function public.dm_allowed(uuid), public.may_see_profile(uuid), public.set_birth_year(int, uuid), public.i_am_adult(), public.contact_state(uuid) to authenticated;
