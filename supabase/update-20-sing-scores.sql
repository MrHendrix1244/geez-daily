-- Ge'ez Daily update 20: students' Sing scores on a priest's lessons, visible to that priest.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once. Needs update-5 (social) first.
-- Adds one table and one function; changes and deletes nothing else.
--
-- What is stored: per student, lesson and line, the best and the last score (0–100), the number of tries, the first
-- words of the line and the time. Numbers only: no recordings. Written only by the student, only for lessons they can see.
-- Read only by that student and the priest who made the lesson. Removed with the lesson or the student's account.
-- A student can switch sharing off in the app (Sing screen → Options); then nothing new is written.

create table if not exists public.sing_scores (
  student_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  line int not null check (line between 0 and 199),
  best int not null check (best between 0 and 100),
  last int not null check (last between 0 and 100),
  tries int not null default 1 check (tries between 1 and 100000),
  words text not null default '' check (char_length(words) <= 80),
  updated_at timestamptz not null default now(),
  primary key (student_id, lesson_id, line)
);
alter table public.sing_scores enable row level security;

drop policy if exists "student and lesson priest read sing scores" on public.sing_scores;
create policy "student and lesson priest read sing scores" on public.sing_scores for select to authenticated
  using (student_id = auth.uid() or public.lesson_priest(lesson_id) = auth.uid());
drop policy if exists "students add own sing scores" on public.sing_scores;
create policy "students add own sing scores" on public.sing_scores for insert to authenticated
  with check (student_id = auth.uid() and public.can_see_lesson(lesson_id));
drop policy if exists "students update own sing scores" on public.sing_scores;
create policy "students update own sing scores" on public.sing_scores for update to authenticated
  using (student_id = auth.uid()) with check (student_id = auth.uid() and public.can_see_lesson(lesson_id));
drop policy if exists "students delete own sing scores" on public.sing_scores;
create policy "students delete own sing scores" on public.sing_scores for delete to authenticated using (student_id = auth.uid());

revoke all on public.sing_scores from anon;
grant select, insert, update, delete on public.sing_scores to authenticated;

-- One call per scored line: keeps the best, replaces the last, counts tries. Runs as the caller, so the rules above apply.
create or replace function public.record_sing(p_lesson uuid, p_line int, p_score int, p_words text default '') returns void
language sql security invoker set search_path = public
as $$
  insert into public.sing_scores (student_id, lesson_id, line, best, last, words)
  values (auth.uid(), p_lesson, p_line, greatest(0, least(100, p_score)), greatest(0, least(100, p_score)), left(coalesce(p_words, ''), 80))
  on conflict (student_id, lesson_id, line) do update
    set best = greatest(public.sing_scores.best, excluded.best), last = excluded.last,
        tries = least(public.sing_scores.tries + 1, 100000), words = excluded.words, updated_at = now();
$$;
revoke execute on function public.record_sing(uuid, int, int, text) from public, anon;
grant execute on function public.record_sing(uuid, int, int, text) to authenticated;
