-- Ge'ez Daily update 8: comments on feed videos and faith cards.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-5 first.
-- Rules enforced by the database: only signed-in members with a profile can comment; you never see comments from
-- people you blocked (or who blocked you); you can delete your own comments, admins can delete any;
-- at most 8 comments a minute per person; reports are visible to admins only.

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  item text not null check (char_length(item) between 1 and 80),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists comments_item_time on public.comments (item, created_at);
create index if not exists comments_user_time on public.comments (user_id, created_at desc);
alter table public.comments enable row level security;

drop policy if exists "read comments" on public.comments;
create policy "read comments" on public.comments for select to authenticated
  using (public.is_member() and not public.blocked_between(user_id, auth.uid()));
drop policy if exists "write own comments" on public.comments;
create policy "write own comments" on public.comments for insert to authenticated
  with check (user_id = auth.uid() and public.is_member() and exists (select 1 from public.profiles p where p.id = auth.uid()));
drop policy if exists "delete own comments" on public.comments;
create policy "delete own comments" on public.comments for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

revoke all on public.comments from anon;
grant select, insert, delete on public.comments to authenticated;   -- no editing: delete and re-post instead

-- replies must belong to the same video; replying to someone who blocked you is refused; simple rate limit
create or replace function public.comments_guard() returns trigger language plpgsql security definer set search_path = public
as $$ declare p record; begin
  new.body := btrim(new.body);
  if new.parent_id is not null then
    select item, user_id into p from comments where id = new.parent_id;
    if not found or p.item <> new.item then raise exception 'reply must be to a comment on the same item'; end if;
    if public.blocked_between(p.user_id, new.user_id) then raise exception 'cannot reply to this person'; end if;
  end if;
  if (select count(*) from comments where user_id = new.user_id and created_at > now() - interval '1 minute') >= 8 then
    raise exception 'too many comments, wait a minute';
  end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists comments_guard on public.comments;
create trigger comments_guard before insert on public.comments for each row execute function public.comments_guard();

create table if not exists public.comment_reports (
  comment_id uuid not null references public.comments(id) on delete cascade,
  reporter uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter)
);
alter table public.comment_reports enable row level security;
drop policy if exists "report comments" on public.comment_reports;
create policy "report comments" on public.comment_reports for insert to authenticated with check (reporter = auth.uid() and public.is_member());
drop policy if exists "admins read reports" on public.comment_reports;
create policy "admins read reports" on public.comment_reports for select to authenticated using (public.is_admin());
revoke all on public.comment_reports from anon;
grant select, insert on public.comment_reports to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.comments; exception when duplicate_object then null; end;
end $$;
