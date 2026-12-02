-- Ge'ez Daily update 6: voice and video calls.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-5 first.
-- A call belongs to a conversation. Only members of that conversation can see the call, ring it,
-- or join its private signalling channel. The sound and picture go device to device, encrypted.

create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  caller_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'audio' check (kind in ('audio','video')),
  status text not null default 'ringing' check (status in ('ringing','active','ended','missed','declined')),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz
);
create index if not exists calls_conv_time on public.calls (conversation_id, created_at desc);
alter table public.calls enable row level security;

drop policy if exists "see calls in own conversations" on public.calls;
create policy "see calls in own conversations" on public.calls for select to authenticated
  using (public.in_conversation(conversation_id));
drop policy if exists "start calls in own conversations" on public.calls;
create policy "start calls in own conversations" on public.calls for insert to authenticated
  with check (caller_id = auth.uid() and status = 'ringing' and public.in_conversation(conversation_id) and not public.dm_blocked(conversation_id));
drop policy if exists "update calls in own conversations" on public.calls;
create policy "update calls in own conversations" on public.calls for update to authenticated
  using (public.in_conversation(conversation_id)) with check (public.in_conversation(conversation_id));

revoke all on public.calls from anon;
grant select, insert on public.calls to authenticated;
grant update (status, answered_at, ended_at) on public.calls to authenticated;  -- nobody can move a call to another chat or caller

-- Private signalling channel "call:<call id>": only members of the call's conversation, and only for recent calls.
create or replace function public.can_join_call(t text) returns boolean language sql stable security definer set search_path = public
as $$ select case when t ~ '^call:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then exists (select 1 from calls c where c.id = substring(t from 6)::uuid and c.created_at > now() - interval '12 hours'
               and public.in_conversation(c.conversation_id) and not public.dm_blocked(c.conversation_id))
  else false end $$;
revoke execute on function public.can_join_call(text) from public, anon;
grant execute on function public.can_join_call(text) to authenticated;

drop policy if exists "call members receive signals" on realtime.messages;
create policy "call members receive signals" on realtime.messages for select to authenticated
  using (realtime.messages.extension in ('broadcast','presence') and public.can_join_call(realtime.topic()));
drop policy if exists "call members send signals" on realtime.messages;
create policy "call members send signals" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension in ('broadcast','presence') and public.can_join_call(realtime.topic()));

do $$ begin
  begin alter publication supabase_realtime add table public.calls; exception when duplicate_object then null; end;
end $$;
