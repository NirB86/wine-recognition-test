-- Bottle reminders: phone notifications when a bottle in your cellar should be opened.
-- Run once in the Supabase SQL editor (safe to run again). Then deploy the function
-- supabase/functions/bottle-reminders (see app/README.md, "Bottle reminders").
--
-- push_subs: one row per phone that asked for reminders: where to send (the browser's push address and
-- keys) and what to remind and when (wine names and dates, written by the app). No account needed.
-- Nobody can read it through the app or the public key: only the function, with the service key.
create table if not exists public.push_subs (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) < 1000),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  reminders jsonb not null default '{}'::jsonb check (jsonb_typeof(reminders) = 'object' and length(reminders::text) < 20000),
  sent jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.push_subs enable row level security; -- and no policies: closed to the app

-- The key pair that signs the notifications, made by the function on its first run. Closed to the app too.
create table if not exists public.push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_jwk jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.push_keys enable row level security;

-- Newer Supabase projects don't grant table access by default: only the function's service role may use
-- these two tables (row level security has no policies, so the app's keys still see nothing).
grant select, insert, update, delete on public.push_subs to service_role;
grant select, insert, update, delete on public.push_keys to service_role;

-- The app saves its phone's address and reminders (again on each change). Knowing the address is
-- what lets a phone change its own row: push addresses are long random URLs nobody else sees.
create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_reminders jsonb)
returns void language sql security definer set search_path = public as $$
  insert into push_subs (endpoint, p256dh, auth, reminders, updated_at)
  values (p_endpoint, p_p256dh, p_auth, coalesce(p_reminders, '{}'::jsonb), now())
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, reminders = excluded.reminders, updated_at = now();
$$;

-- Reminders turned off on a phone.
create or replace function public.delete_push(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint;
$$;

revoke all on function public.save_push(text, text, text, jsonb) from public;
revoke all on function public.delete_push(text) from public;
grant execute on function public.save_push(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.delete_push(text) to anon, authenticated;
