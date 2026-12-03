-- Ge'ez Daily update 15: tests set by a priest or teacher.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-12 first.
-- A lesson becomes a test when lessons.exam is set:
--   {mode: "practice" | "independent", attempts: 0 (unlimited) or 1–10, strict: true/false (no tries after the due date),
--    rubric: ["Melody", "Rhythm", ...] (criteria the teacher marks 1–5)}
-- The teacher's feedback can then carry marks per criterion and a decision ("passed" or "again").
-- The database enforces the number of tries and the deadline; students can't delete tries on a test.
alter table public.lessons add column if not exists exam jsonb
  check (exam is null or (jsonb_typeof(exam) = 'object' and pg_column_size(exam) < 2000));
alter table public.feedback add column if not exists rubric jsonb
  check (rubric is null or (jsonb_typeof(rubric) = 'object' and pg_column_size(rubric) < 2000));
alter table public.feedback add column if not exists decision text check (decision is null or decision in ('passed','again'));

create or replace function public.attempts_exam_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare ex jsonb; lim int; due timestamptz;
begin
  select exam into ex from lessons where id = new.lesson_id;
  if ex is null then return new; end if;
  lim := coalesce((ex->>'attempts')::int, 0);
  if lim > 0 and (select count(*) from attempts where lesson_id = new.lesson_id and student_id = new.student_id) >= lim then
    raise exception 'no tries left on this test';
  end if;
  if coalesce((ex->>'strict')::boolean, false) then
    select max(t.due_at) into due from lesson_targets t
      where t.lesson_id = new.lesson_id and (t.student_id = new.student_id or exists (select 1 from class_members m where m.class_id = t.class_id and m.student_id = new.student_id));
    if due is not null and now() > due then raise exception 'the due date for this test has passed'; end if;
  end if;
  return new;
end $$;
drop trigger if exists attempts_exam_guard on public.attempts;
create trigger attempts_exam_guard before insert on public.attempts for each row execute function public.attempts_exam_guard();

drop policy if exists "students delete own attempts" on public.attempts;
create policy "students delete own attempts" on public.attempts for delete to authenticated
  using (student_id = auth.uid() and not exists (select 1 from lessons l where l.id = lesson_id and l.exam is not null));
