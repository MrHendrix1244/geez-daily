-- Ge'ez Daily update 4: no join code. Everyone with a confirmed account is a member.
-- Paste into Supabase → SQL Editor → New query → Run. Safe to run more than once.
-- Note: anyone who finds the app and signs up can then read and post in the shared areas.
-- The admin code still works (Account → Admin code) and admins can remove any post.

-- 1. Everyone who already has an account becomes a member.
insert into public.members(user_id, role) select id, 'member' from auth.users on conflict (user_id) do nothing;

-- 2. New accounts become members automatically.
create or replace function public.auto_member() returns trigger language plpgsql security definer set search_path = public
as $$ begin
  insert into public.members(user_id, role) values (new.id, 'member') on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created_member on auth.users;
create trigger on_auth_user_created_member after insert on auth.users for each row execute function public.auto_member();

-- 3. Safety net used by the app if a signed-in person is somehow not a member yet.
create or replace function public.join_open() returns text language plpgsql security definer set search_path = public
as $$ begin
  if auth.uid() is null then return 'not_signed_in'; end if;
  insert into members(user_id, role) values (auth.uid(), 'member') on conflict (user_id) do nothing;
  return (select role from members where user_id = auth.uid());
end $$;
revoke execute on function public.join_open() from public, anon;
grant execute on function public.join_open() to authenticated;
