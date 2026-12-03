-- Ge'ez Daily update 18: protect reviewed chant words.
-- Before: any priest (verified or not) could edit a published text; the edit turned it back into a draft and hid
-- the reviewed words from everyone. Now only a verified priest or the admin can change a published text.
-- Unverified priests can still write and edit drafts. Paste into Supabase → SQL Editor → New query → Run.
-- Safe to run more than once. Needs update-12. Changes one policy; no data is changed or deleted.
drop policy if exists "priests edit texts" on public.zema_texts;
create policy "priests edit texts" on public.zema_texts for update to authenticated
  using (public.is_priest() and (status = 'draft' or public.is_priest(true)))
  with check (public.is_priest());
