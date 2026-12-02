-- Ge'ez Daily update 3: automatic EOTC video feed.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.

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
