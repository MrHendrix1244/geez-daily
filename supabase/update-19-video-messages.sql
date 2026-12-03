-- Ge'ez Daily update 19: short practice videos between a priest and their own student (Wereb, Aquaquam, posture).
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-5 (social) first.
-- Changes one rule on messages; deletes no data. Files go in the existing private bucket (50 MB per file).
--
-- Who may send a video message: only in a one-to-one conversation where one person teaches the other
-- (an accepted teaching link, or the priest's class has the student). Not in class chats, not between students, not to strangers.
-- Everything else about messages is unchanged (blocking, contact limits, unsending).

alter table public.messages drop constraint if exists messages_kind_check;
alter table public.messages add constraint messages_kind_check check (kind in ('text','voice','photo','lesson','call','video'));

create or replace function public.video_ok(c uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (
  select 1 from conversations v join conversation_members m on m.conversation_id = v.id
  where v.id = c and v.kind = 'dm' and m.user_id <> auth.uid()
    and (public.teaches(auth.uid(), m.user_id) or public.teaches(m.user_id, auth.uid())
         or exists (select 1 from classes k join class_members cm on cm.class_id = k.id
                    where (k.priest_id = auth.uid() and cm.student_id = m.user_id)
                       or (k.priest_id = m.user_id and cm.student_id = auth.uid())))) $$;
revoke execute on function public.video_ok(uuid) from public, anon;
grant execute on function public.video_ok(uuid) to authenticated;

-- A restrictive policy is added to the existing insert rules, so both must pass.
drop policy if exists "videos only between priest and student" on public.messages;
create policy "videos only between priest and student" on public.messages as restrictive for insert to authenticated
  with check (kind <> 'video' or public.video_ok(conversation_id));
