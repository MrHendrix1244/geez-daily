-- Ge'ez Daily update 14: the app's own estimate for takes sent to a priest, for checking the app against teachers.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-13 first.
-- Only numbers are stored (the app's estimate), never audio, and only when the student ticks the box to allow it.
-- Teachers can't read these rows, so their ratings stay blind; only the admin reads both, to compare them.
create table if not exists public.take_estimates (
  msg_id text primary key check (char_length(msg_id) between 1 and 200),
  student uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_key text not null default '' check (char_length(item_key) <= 400),
  est jsonb not null check (jsonb_typeof(est) = 'object' and pg_column_size(est) < 4000),
  created_at timestamptz not null default now()
);
alter table public.take_estimates enable row level security;
drop policy if exists "student adds own estimate" on public.take_estimates;
create policy "student adds own estimate" on public.take_estimates for insert to authenticated
  with check (student = auth.uid() and exists (select 1 from messages m where m.id::text = msg_id and m.sender_id = auth.uid()));
drop policy if exists "admin reads estimates" on public.take_estimates;
create policy "admin reads estimates" on public.take_estimates for select to authenticated using (public.is_admin() or student = auth.uid());
drop policy if exists "student deletes own estimate" on public.take_estimates;
create policy "student deletes own estimate" on public.take_estimates for delete to authenticated using (student = auth.uid());
revoke update on public.take_estimates from anon, authenticated;
grant select, insert, delete on public.take_estimates to authenticated;
-- a priest may rate only a take that was sent to them
drop policy if exists "priests rate" on public.zema_ratings;
create policy "priests rate" on public.zema_ratings for insert to authenticated with check (rater = auth.uid() and public.is_priest()
  and exists (select 1 from messages m join conversation_members cm on cm.conversation_id = m.conversation_id where m.id::text = take_ref and cm.user_id = auth.uid() and m.sender_id <> auth.uid()));
