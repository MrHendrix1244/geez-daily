-- Ge'ez Daily update 16: priests share video playlists with their students and classes.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-5 (teaching) first.
-- Adds two tables only; changes and deletes no existing data.
-- A playlist stores references to feed videos (id, YouTube id, title), never copies of videos.

create table if not exists public.shared_playlists (
  id uuid primary key default gen_random_uuid(),
  priest_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  note text not null default '' check (char_length(note) <= 500),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 200 and pg_column_size(items) < 60000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.playlist_targets (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.shared_playlists(id) on delete cascade,
  student_id uuid references auth.users(id) on delete cascade,
  class_id uuid references public.classes(id) on delete cascade,
  created_at timestamptz not null default now(),
  check ((student_id is null) <> (class_id is null))
);
create unique index if not exists playlist_targets_student on public.playlist_targets(playlist_id, student_id) where student_id is not null;
create unique index if not exists playlist_targets_class on public.playlist_targets(playlist_id, class_id) where class_id is not null;

create or replace function public.playlist_priest(p uuid) returns uuid language sql stable security definer set search_path = public
as $$ select priest_id from shared_playlists where id = p $$;
create or replace function public.can_see_playlist(p uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from shared_playlists where id = p and priest_id = auth.uid())
          or exists (select 1 from playlist_targets t where t.playlist_id = p and (t.student_id = auth.uid() or (t.class_id is not null and public.in_class(t.class_id)))) $$;

alter table public.shared_playlists enable row level security;
alter table public.playlist_targets enable row level security;

drop policy if exists "see shared playlists" on public.shared_playlists;
create policy "see shared playlists" on public.shared_playlists for select to authenticated using (priest_id = auth.uid() or public.can_see_playlist(id));
drop policy if exists "priests create playlists" on public.shared_playlists;
create policy "priests create playlists" on public.shared_playlists for insert to authenticated with check (priest_id = auth.uid() and public.is_priest());
drop policy if exists "priests edit playlists" on public.shared_playlists;
create policy "priests edit playlists" on public.shared_playlists for update to authenticated using (priest_id = auth.uid()) with check (priest_id = auth.uid());
drop policy if exists "priests delete playlists" on public.shared_playlists;
create policy "priests delete playlists" on public.shared_playlists for delete to authenticated using (priest_id = auth.uid());

drop policy if exists "see playlist targets" on public.playlist_targets;
create policy "see playlist targets" on public.playlist_targets for select to authenticated
  using (public.playlist_priest(playlist_id) = auth.uid() or student_id = auth.uid() or (class_id is not null and public.in_class(class_id)));
drop policy if exists "priests share with own students" on public.playlist_targets;
create policy "priests share with own students" on public.playlist_targets for insert to authenticated
  with check (public.playlist_priest(playlist_id) = auth.uid() and ((student_id is not null and public.teaches(auth.uid(), student_id)) or (class_id is not null and public.is_class_priest(class_id))));
drop policy if exists "priests unshare" on public.playlist_targets;
create policy "priests unshare" on public.playlist_targets for delete to authenticated using (public.playlist_priest(playlist_id) = auth.uid());

revoke all on public.shared_playlists, public.playlist_targets from anon;
grant select, insert, update, delete on public.shared_playlists, public.playlist_targets to authenticated;
revoke execute on function public.playlist_priest(uuid), public.can_see_playlist(uuid) from public, anon;
grant execute on function public.playlist_priest(uuid), public.can_see_playlist(uuid) to authenticated;
