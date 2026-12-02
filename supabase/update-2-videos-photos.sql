-- Ge'ez Daily update 2: videos on the Home tab, photos in messages.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.

-- Members may add videos to the shared list (each person can edit or remove their own; admins can remove any).
create or replace function public.can_write(c text, i text) returns boolean language sql stable
as $$
  select case
    when c in ('people','msgs','subs','revs') then i = auth.uid()::text
    when c ~ '^(subs|revs)/[^/]+/audio$' then split_part(c, '/', 2) = auth.uid()::text
    when c in ('lines','recs','audio','videos') then true
    else false end
$$;

-- A private bucket for photos and videos (50 MB per file, the most the free plan allows).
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
