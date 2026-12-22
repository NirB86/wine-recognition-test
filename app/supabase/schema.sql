-- Wine memory: account sync. Paste into Supabase → SQL Editor → Run (once; safe to re-run).
--
-- One row per synced record (a wine, vintage, tasting or photo), stored as JSON.
-- The newest change wins: a row is only replaced by a change made later on a phone.
-- Photos themselves go to the private storage bucket "photos", in a folder per user.

create table if not exists public.records (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  kind       text not null check (kind in ('wines', 'vintages', 'tastings', 'photos')),
  id         text not null,
  data       jsonb,                                -- null once deleted
  deleted    boolean not null default false,
  updated_at timestamptz not null,                 -- when it changed on the phone
  synced_at  timestamptz not null default now(),   -- when the server got it
  primary key (user_id, kind, id)
);
create index if not exists records_user_synced on public.records (user_id, synced_at);

alter table public.records enable row level security;
-- Newer Supabase projects don't grant table access to signed-in users by default.
-- The policy below still limits each user to their own rows.
revoke all on public.records from anon;
grant select, insert, update, delete on public.records to authenticated;
drop policy if exists "own records" on public.records;
create policy "own records" on public.records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.records_set_synced_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.synced_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists records_synced on public.records;
create trigger records_synced before insert or update on public.records
  for each row execute function public.records_set_synced_at();

-- Upload a batch of changes; an older change never overwrites a newer one.
create or replace function public.push_records(rows jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.records (user_id, kind, id, data, deleted, updated_at)
  select auth.uid(), r.kind, r.id, r.data, coalesce(r.deleted, false), r.updated_at
  from jsonb_to_recordset(rows) as r(kind text, id text, data jsonb, deleted boolean, updated_at timestamptz)
  on conflict (user_id, kind, id) do update
    set data = excluded.data, deleted = excluded.deleted, updated_at = excluded.updated_at
    where public.records.updated_at < excluded.updated_at;
$$;
revoke execute on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;

-- Photo files
insert into storage.buckets (id, name, public) values ('photos', 'photos', false)
  on conflict (id) do nothing;
drop policy if exists "own photos select" on storage.objects;
drop policy if exists "own photos insert" on storage.objects;
drop policy if exists "own photos update" on storage.objects;
drop policy if exists "own photos delete" on storage.objects;
create policy "own photos select" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own photos insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own photos update" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
