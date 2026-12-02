-- Ge'ez Daily update 10: progress synced to your account, the weekly league, and daily reminders.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-5 and update-9 first.

-- ---------- progress: one row per person ----------
-- data = everything the app keeps on the phone (XP, streak, words, saved posts, chant scores, reading places).
-- The other columns are copies of a few numbers so the league and reminders can use them.
create table if not exists public.progress (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 600000),
  xp int not null default 0 check (xp between 0 and 10000000),
  week text not null default '',
  week_xp int not null default 0 check (week_xp between 0 and 50000),
  streak int not null default 0 check (streak between 0 and 100000),
  last_day text not null default '',          -- the last day with XP, in the person's own time zone (YYYY-MM-DD)
  tz_offset int not null default 0 check (tz_offset between -900 and 900), -- minutes, as JavaScript's getTimezoneOffset()
  listed boolean not null default true,      -- shown in the league
  remind_hour int check (remind_hour between 0 and 23), -- null = no daily reminder
  last_reminded text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.progress add column if not exists remind_hour int check (remind_hour between 0 and 23);
alter table public.progress enable row level security;
drop policy if exists "own progress" on public.progress;
create policy "own progress" on public.progress for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.progress from anon;
grant select, insert, update, delete on public.progress to authenticated;

-- ---------- the weekly league ----------
-- Only names, weekly XP and streaks of people who chose to be listed; never the rest of their progress.
-- scope 'all' = everyone in the app, 'friends' = people you share a chat or class with.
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
    and not exists (select 1 from public.blocks x where (x.blocker = auth.uid() and x.blocked = b.user_id) or (x.blocker = b.user_id and x.blocked = auth.uid()))
    and (scope <> 'friends' or b.user_id = auth.uid() or exists (
      select 1 from public.conversation_members a join public.conversation_members c on c.conversation_id = a.conversation_id
      where a.user_id = auth.uid() and c.user_id = b.user_id))
  order by b.wxp desc, b.st desc, 2
  limit 100
$$;
revoke all on function public.leaderboard(text) from public, anon;
grant execute on function public.leaderboard(text) to authenticated;

-- ---------- daily reminders ----------
-- Every 15 minutes the database asks the "push" Edge Function to remind people whose chosen hour has come
-- and who haven't practised today. The shared secret proves the request comes from here.
create table if not exists public.push_cron (id int primary key check (id = 1), secret text not null);
alter table public.push_cron enable row level security;
revoke all on public.push_cron from anon, authenticated;
insert into public.push_cron (id, secret) values (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (id) do nothing;

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule('geez-daily-reminders', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://elzwtbledsaeuyemhcyp.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron', (select secret from public.push_cron where id = 1)),
    body := '{"action":"remind"}'::jsonb,
    timeout_milliseconds := 20000
  );
$job$);
