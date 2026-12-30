-- Limits for the AI label reader (supabase/functions/claude). Run once in the SQL Editor; safe to re-run.
-- Each signed-in user may send a few reads a day, and all users together a few hundred, so the
-- Claude credit can't be spent by one person or by a flood. The function passes the limits in.
create table if not exists public.ai_use (
  user_id uuid not null references auth.users on delete cascade,
  day     date not null default current_date,
  n       int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_use enable row level security;
revoke all on public.ai_use from anon, authenticated; -- changed only through ai_take()

create or replace function public.ai_take(per_user int, total int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare used int;
begin
  if auth.uid() is null then return false; end if;
  if (select coalesce(sum(n), 0) from public.ai_use where day = current_date) >= least(greatest(total, 1), 5000) then
    return false;
  end if;
  select n into used from public.ai_use where user_id = auth.uid() and day = current_date;
  if coalesce(used, 0) >= least(greatest(per_user, 1), 200) then return false; end if; -- refused reads aren't counted
  insert into public.ai_use (user_id, day, n) values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set n = public.ai_use.n + 1;
  return true;
end $$;
revoke execute on function public.ai_take(int, int) from public;
grant execute on function public.ai_take(int, int) to authenticated;
