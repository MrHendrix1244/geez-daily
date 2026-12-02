-- Ge'ez Daily update 9: notifications for calls and messages when the app is closed.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-5 and update-6 first.
-- Then deploy the "push" Edge Function (no secrets needed: it makes its own keys and keeps them in push_config).

-- One row per phone/browser that turned notifications on.
create table if not exists public.push_subs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) < 1000),
  p256dh text not null check (char_length(p256dh) < 200),
  auth text not null check (char_length(auth) < 100),
  created_at timestamptz not null default now()
);
create index if not exists push_subs_user on public.push_subs (user_id);
alter table public.push_subs enable row level security;
drop policy if exists "see own push subscriptions" on public.push_subs;
create policy "see own push subscriptions" on public.push_subs for select to authenticated using (user_id = auth.uid());
drop policy if exists "remove own push subscriptions" on public.push_subs;
create policy "remove own push subscriptions" on public.push_subs for delete to authenticated using (user_id = auth.uid());
revoke all on public.push_subs from anon;
grant select, delete on public.push_subs to authenticated;

-- Saving goes through this function so that a phone that changes hands (sign out, sign in as someone else)
-- moves to the new person instead of failing.
create or replace function public.save_push_sub(ep text, k text, a text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if ep !~ '^https://' then raise exception 'bad endpoint'; end if;
  insert into public.push_subs (user_id, endpoint, p256dh, auth) values (auth.uid(), ep, k, a)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  -- keep at most 10 devices per person
  delete from public.push_subs where user_id = auth.uid() and id not in (select id from public.push_subs where user_id = auth.uid() order by created_at desc limit 10);
end $$;
revoke all on function public.save_push_sub(text, text, text) from public, anon;
grant execute on function public.save_push_sub(text, text, text) to authenticated;

-- The server's signing keys. No policies: nobody but the Edge Function (service role) can read it.
create table if not exists public.push_config (
  id int primary key check (id = 1),
  pub text not null,
  priv jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
