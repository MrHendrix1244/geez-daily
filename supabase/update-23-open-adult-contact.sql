-- update-23 (v116): adults can message and call each other directly, with no message request first.
-- Run once in Supabase → SQL Editor. Safe to run again.
--
-- What changes: can_contact() lets two adults (both gave a birth year of 18+) talk straight away. Message requests are
-- no longer needed between adults (old requests stay in the table, unused).
-- What stays: children (under 18 or no birth year given) can still talk only with their classmates, their teachers
-- and priests who teach them; blocking stops all contact both ways; messages can still be reported.
-- To go back to requests between adults, run update-11-safety.sql's can_contact() again.

create or replace function public.can_contact(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public
as $$ select a is not null and b is not null and a <> b and not public.blocked_between(a, b) and (
  public.shares_class(a, b) or public.teaches(a, b) or public.teaches(b, a)
  or (not public.is_minor(a) and not public.is_minor(b))) $$;
