-- Cépage: friends, the shared wine list and shared scan logs.
-- Paste into Supabase → SQL Editor → Run, after schema.sql (once; safe to re-run).
--
-- What others can see, and nothing more:
--   * Shared wine list: wine facts (name, producer, country, region, colour, grapes, barcodes) of
--     wines people add or barcodes they teach, if their "add to the shared list" setting is on.
--     Never who added them, and never ratings or notes. Readable by anyone using the app.
--   * Friends: only after both sides agreed (one asks with an invite link, the other accepts). Each
--     person chooses what friends see: nothing, stars, or stars and notes. Never place, people,
--     photos or anything else in a tasting.
--   * Scan logs: only from people who turned on "share my scan log". Readable by the project's
--     owner in the Supabase dashboard (the table editor ignores these rules), not by other users.
--
-- Note: the project's owner can read every table in the dashboard, synced records included.

-- Each person's name and choices.
create table if not exists public.profiles (
  user_id      uuid primary key default auth.uid() references auth.users on delete cascade,
  name         text not null default '' check (length(name) <= 60),
  share_wines  boolean not null default true,
  friends_see  text not null default 'stars' check (friends_see in ('nothing', 'stars', 'notes')),
  share_scans  boolean not null default false,
  updated_at   timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from anon;
grant select, insert, update on public.profiles to authenticated;
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Shared wine list: one row per wine someone shares, keyed by the wine's key on their phone.
-- For a wine from the app's list (key "x:…") only the barcodes they taught matter.
create table if not exists public.shared_wines (
  owner      uuid not null default auth.uid() references auth.users on delete cascade,
  key        text not null check (length(key) <= 80),
  name       text not null default '' check (length(name) <= 200),
  winery     text not null default '' check (length(winery) <= 200),
  country    text not null default '' check (length(country) <= 80),
  region     text not null default '' check (length(region) <= 120),
  type       text not null default '' check (length(type) <= 40),
  grapes     text[] not null default '{}' check (cardinality(grapes) <= 20),
  barcodes   text[] not null default '{}' check (cardinality(barcodes) <= 20),
  updated_at timestamptz not null default now(),
  primary key (owner, key)
);
alter table public.shared_wines enable row level security;
revoke all on public.shared_wines from anon;
grant select, insert, update, delete on public.shared_wines to authenticated;
drop policy if exists "own shared wines" on public.shared_wines;
create policy "own shared wines" on public.shared_wines for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- The whole list for the app to search, without who shared what. A private wine's id is a hash of
-- its owner and key, the same id friend_tastings() uses, so a friend's rating finds the wine.
create or replace function public.shared_wine_list()
returns table (id text, key text, name text, winery text, country text, region text, type text,
               grapes text[], barcodes text[], mine boolean)
language sql stable security definer set search_path = '' as $$
  select case when s.key like 'x:%' then s.key else 's:' || md5(s.owner::text || '|' || s.key) end,
         s.key, s.name, s.winery, s.country, s.region, s.type, s.grapes, s.barcodes,
         s.owner = auth.uid()
  from public.shared_wines s
  join public.profiles p on p.user_id = s.owner and p.share_wines
  limit 50000;
$$;
revoke execute on function public.shared_wine_list() from public;
grant execute on function public.shared_wine_list() to anon, authenticated;

-- Friends: a row per direction. 'asked' until the other side accepts; then both directions are 'ok'.
create table if not exists public.friends (
  me         uuid not null references auth.users on delete cascade,
  other      uuid not null references auth.users on delete cascade,
  status     text not null check (status in ('asked', 'ok')),
  created_at timestamptz not null default now(),
  primary key (me, other),
  check (me <> other)
);
alter table public.friends enable row level security;
revoke all on public.friends from anon, authenticated; -- changed only through the functions below

create or replace function public.ask_friend(friend uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  if friend = uid then return 'self'; end if;
  if not exists (select 1 from auth.users where id = friend) then return 'unknown'; end if;
  -- They asked me already: that's a yes from both sides.
  if exists (select 1 from public.friends where me = friend and other = uid) then
    insert into public.friends values (uid, friend, 'ok') on conflict (me, other) do update set status = 'ok';
    update public.friends set status = 'ok' where me = friend and other = uid;
    return 'friends';
  end if;
  insert into public.friends values (uid, friend, 'asked') on conflict do nothing;
  return 'asked';
end $$;

create or replace function public.answer_friend(friend uuid, yes boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sign in first'; end if;
  if not exists (select 1 from public.friends where me = friend and other = uid) then return; end if;
  if yes then
    update public.friends set status = 'ok' where me = friend and other = uid;
    insert into public.friends values (uid, friend, 'ok') on conflict (me, other) do update set status = 'ok';
  else
    delete from public.friends where me = friend and other = uid;
  end if;
end $$;

create or replace function public.remove_friend(friend uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friends where (me = auth.uid() and other = friend) or (me = friend and other = auth.uid());
$$;

-- My friends and requests, with the names they chose.
create or replace function public.my_friends()
returns table (user_id uuid, name text, state text)
language sql stable security definer set search_path = '' as $$
  select o.other, coalesce(p.name, ''), case when o.status = 'ok' then 'friend' else 'i_asked' end
  from public.friends o left join public.profiles p on p.user_id = o.other
  where o.me = auth.uid()
  union all
  select i.me, coalesce(p.name, ''), 'asked_me'
  from public.friends i left join public.profiles p on p.user_id = i.me
  where i.other = auth.uid() and i.status = 'asked'
    and not exists (select 1 from public.friends o where o.me = auth.uid() and o.other = i.me);
$$;

-- Friends' tastings: stars (and notes, if they chose so), with the wine's name for private wines.
create or replace function public.friend_tastings()
returns table (friend uuid, friend_name text, wine_key text, wine_name text, winery text,
               year int, rating numeric, date text, notes text)
language sql stable security definer set search_path = '' as $$
  select r.user_id, p.name,
         case when r.data->>'wineKey' like 'p:%' then 's:' || md5(r.user_id::text || '|' || (r.data->>'wineKey'))
              else r.data->>'wineKey' end,
         coalesce(w.data->>'name', ''), coalesce(w.data->>'winery', ''),
         (r.data->>'year')::int, (r.data->>'rating')::numeric, r.data->>'date',
         case when p.friends_see = 'notes' then left(r.data->>'notes', 500) end
  from public.friends a
  join public.friends b on b.me = a.other and b.other = a.me and b.status = 'ok'
  join public.profiles p on p.user_id = a.other and p.friends_see <> 'nothing'
  join public.records r on r.user_id = a.other and r.kind = 'tastings' and not r.deleted
  left join public.records w on w.user_id = r.user_id and w.kind = 'wines' and w.id = r.data->>'wineKey'
  where a.me = auth.uid() and a.status = 'ok'
  limit 20000;
$$;

revoke execute on function public.ask_friend(uuid), public.answer_friend(uuid, boolean), public.remove_friend(uuid),
  public.my_friends(), public.friend_tastings() from public, anon;
grant execute on function public.ask_friend(uuid), public.answer_friend(uuid, boolean), public.remove_friend(uuid),
  public.my_friends(), public.friend_tastings() to authenticated;

-- Words read on labels people confirmed ("Yes, this one"): the next scan of that label, by anyone, finds
-- the wine however the reader spelled it (app/src/lib/learned.ts). Shared with the wines you share.
create table if not exists public.label_words (
  owner      uuid not null default auth.uid() references auth.users on delete cascade,
  key        text not null check (length(key) <= 80),
  words      text[] not null check (cardinality(words) <= 40),
  updated_at timestamptz not null default now(),
  primary key (owner, key)
);
alter table public.label_words enable row level security;
revoke all on public.label_words from anon;
grant select, insert, update, delete on public.label_words to authenticated;
drop policy if exists "own label words" on public.label_words;
create policy "own label words" on public.label_words for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- Everyone's, without who read what. A private wine's key becomes the id shared_wine_list() gives it;
-- one that isn't shared is left out (nobody else could find it).
create or replace function public.label_words_list()
returns table (key text, words text[], mine boolean)
language sql stable security definer set search_path = '' as $$
  select case when l.key like 'x:%' then l.key else 's:' || md5(l.owner::text || '|' || l.key) end,
         l.words, l.owner = auth.uid()
  from public.label_words l
  join public.profiles p on p.user_id = l.owner and p.share_wines
  where l.key like 'x:%' or exists (select 1 from public.shared_wines s where s.owner = l.owner and s.key = l.key)
  limit 50000;
$$;
revoke execute on function public.label_words_list() from public;
grant execute on function public.label_words_list() to anon, authenticated;

-- Scan logs shared to improve recognition: written by their owners, read in the dashboard.
create table if not exists public.scan_reports (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null check (length(id) <= 80),
  data        jsonb not null check (pg_column_size(data) <= 8000),
  received_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.scan_reports enable row level security;
revoke all on public.scan_reports from anon;
grant select, insert, update on public.scan_reports to authenticated;
drop policy if exists "own scan reports" on public.scan_reports;
create policy "own scan reports" on public.scan_reports for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Feedback from the app's "Feedback" button: a few sentences, the screen it was sent from, and the
-- app's language and version. Anyone using the app can send one (signed in or not); nobody can read
-- them through the app. The project's owner reads them in the dashboard (Table Editor → feedback).
create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  user_id    uuid default auth.uid() references auth.users on delete set null,
  message    text not null check (length(message) between 1 and 2000),
  screen     text not null default '' check (length(screen) <= 200),
  lang       text not null default '' check (length(lang) <= 10),
  version    text not null default '' check (length(version) <= 40),
  device     text not null default '' check (length(device) <= 200),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant insert (message, screen, lang, version, device) on public.feedback to anon, authenticated;
drop policy if exists "send feedback" on public.feedback;
create policy "send feedback" on public.feedback for insert to anon, authenticated
  with check (user_id is not distinct from auth.uid());

-- Wines people suggest for everyone ("Help Corkino grow" on the add-a-wine form), signed in or not.
-- Only the wine's facts: never who sent it. They join the shared wine list at once; the project's
-- owner hides a wrong one in the dashboard (Table Editor → suggested_wines → untick "shown").
create table if not exists public.suggested_wines (
  id         text primary key, -- 's:' and a hash of producer and name: the same wine twice is one row
  name       text not null check (length(name) between 2 and 200),
  winery     text not null default '' check (length(winery) <= 200),
  country    text not null default '' check (length(country) <= 80),
  region     text not null default '' check (length(region) <= 120),
  type       text not null default '' check (length(type) <= 40),
  grapes     text[] not null default '{}' check (cardinality(grapes) <= 20),
  shown      boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.suggested_wines enable row level security;
revoke all on public.suggested_wines from anon, authenticated;

create or replace function public.suggest_wine(p_name text, p_winery text, p_country text, p_region text,
                                               p_type text, p_grapes text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare
  n text := btrim(coalesce(p_name, ''));
  w text := btrim(coalesce(p_winery, ''));
  wid text;
begin
  if length(n) < 2 or length(n) > 200 or length(w) > 200 then return null; end if;
  -- a flood guard: the app's people add a few wines a day, not hundreds an hour
  if (select count(*) from public.suggested_wines where created_at > now() - interval '1 hour') >= 300 then return null; end if;
  wid := 's:' || md5('suggested|' || lower(w) || '|' || lower(n));
  insert into public.suggested_wines (id, name, winery, country, region, type, grapes)
  values (wid, n, w, left(btrim(coalesce(p_country, '')), 80), left(btrim(coalesce(p_region, '')), 120),
          left(btrim(coalesce(p_type, '')), 40),
          coalesce((select array_agg(left(btrim(g), 60)) from unnest(p_grapes[1:20]) g where btrim(g) <> ''), '{}'))
  on conflict (id) do nothing;
  return wid;
end $$;
revoke execute on function public.suggest_wine(text, text, text, text, text, text[]) from public;
grant execute on function public.suggest_wine(text, text, text, text, text, text[]) to anon, authenticated;

-- The shared list again, now with the suggested wines (same columns as before).
create or replace function public.shared_wine_list()
returns table (id text, key text, name text, winery text, country text, region text, type text,
               grapes text[], barcodes text[], mine boolean)
language sql stable security definer set search_path = '' as $$
  (select case when s.key like 'x:%' then s.key else 's:' || md5(s.owner::text || '|' || s.key) end,
          s.key, s.name, s.winery, s.country, s.region, s.type, s.grapes, s.barcodes,
          s.owner = auth.uid()
   from public.shared_wines s
   join public.profiles p on p.user_id = s.owner and p.share_wines
   limit 50000)
  union all
  (select g.id, g.id, g.name, g.winery, g.country, g.region, g.type, g.grapes, '{}'::text[], false
   from public.suggested_wines g where g.shown
   order by g.created_at limit 50000);
$$;
revoke execute on function public.shared_wine_list() from public;
grant execute on function public.shared_wine_list() to anon, authenticated;

-- A wine someone adds reaches everyone only once a second person backs it (31 Dec 2026). Until then it
-- is shown to its owner and their friends. Backed means: another signed-in user confirmed it from a scan
-- (confirm_wine), the same wine was suggested twice, or the project's owner approved it in the dashboard
-- (Table Editor → wine_approvals → Insert row with the wine's id, the "s:…" in shared_wine_list).
create table if not exists public.wine_confirms (
  id      text not null check (id like 's:%' and length(id) <= 80),
  by_user uuid not null default auth.uid() references auth.users on delete cascade,
  at      timestamptz not null default now(),
  primary key (id, by_user)
);
alter table public.wine_confirms enable row level security;
revoke all on public.wine_confirms from anon, authenticated; -- written only through confirm_wine()

create table if not exists public.wine_approvals (
  id text primary key,
  at timestamptz not null default now()
);
alter table public.wine_approvals enable row level security;
revoke all on public.wine_approvals from anon, authenticated;

alter table public.suggested_wines add column if not exists times int not null default 1;

create or replace function public.confirm_wine(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_id is null or p_id not like 's:%' or length(p_id) > 80 then return; end if;
  insert into public.wine_confirms (id, by_user) values (p_id, auth.uid()) on conflict do nothing;
end $$;
revoke execute on function public.confirm_wine(text) from public;
grant execute on function public.confirm_wine(text) to authenticated;

create or replace function public.suggest_wine(p_name text, p_winery text, p_country text, p_region text,
                                               p_type text, p_grapes text[]) returns text
language plpgsql security definer set search_path = '' as $$
declare
  n text := btrim(coalesce(p_name, ''));
  w text := btrim(coalesce(p_winery, ''));
  wid text;
begin
  if length(n) < 2 or length(n) > 200 or length(w) > 200 then return null; end if;
  if (select count(*) from public.suggested_wines where created_at > now() - interval '1 hour') >= 300 then return null; end if;
  wid := 's:' || md5('suggested|' || lower(w) || '|' || lower(n));
  insert into public.suggested_wines (id, name, winery, country, region, type, grapes)
  values (wid, n, w, left(btrim(coalesce(p_country, '')), 80), left(btrim(coalesce(p_region, '')), 120),
          left(btrim(coalesce(p_type, '')), 40),
          coalesce((select array_agg(left(btrim(g), 60)) from unnest(p_grapes[1:20]) g where btrim(g) <> ''), '{}'))
  on conflict (id) do update set times = least(public.suggested_wines.times + 1, 1000);
  return wid;
end $$;
revoke execute on function public.suggest_wine(text, text, text, text, text, text[]) from public;
grant execute on function public.suggest_wine(text, text, text, text, text, text[]) to anon, authenticated;

create or replace function public.shared_wine_list()
returns table (id text, key text, name text, winery text, country text, region text, type text,
               grapes text[], barcodes text[], mine boolean)
language sql stable security definer set search_path = '' as $$
  (select x.id, x.key, x.name, x.winery, x.country, x.region, x.type, x.grapes, x.barcodes, x.owner = auth.uid()
   from (select case when s.key like 'x:%' then s.key else 's:' || md5(s.owner::text || '|' || s.key) end as id, s.*
         from public.shared_wines s
         join public.profiles p on p.user_id = s.owner and p.share_wines) x
   where x.key like 'x:%'                               -- barcodes taught for a wine of the app's list
      or x.owner = auth.uid()
      or exists (select 1 from public.friends f where f.me = auth.uid() and f.other = x.owner and f.status = 'ok')
      or exists (select 1 from public.wine_confirms c where c.id = x.id and c.by_user <> x.owner)
      or exists (select 1 from public.wine_approvals a where a.id = x.id)
   limit 50000)
  union all
  (select g.id, g.id, g.name, g.winery, g.country, g.region, g.type, g.grapes, '{}'::text[], false
   from public.suggested_wines g
   where g.shown and (g.times >= 2
      or exists (select 1 from public.wine_confirms c where c.id = g.id)
      or exists (select 1 from public.wine_approvals a where a.id = g.id))
   order by g.created_at limit 50000);
$$;
revoke execute on function public.shared_wine_list() from public;
grant execute on function public.shared_wine_list() to anon, authenticated;
