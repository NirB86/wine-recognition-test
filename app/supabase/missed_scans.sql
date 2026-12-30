-- The shared scan logs, for scripts/scan_review.py: run in Supabase → SQL Editor, then Export → CSV.
-- Read-only. No user ids: each person is just "phone 1", "phone 2"…; "added" is the wine someone
-- added after a scan that missed (from the shared wine list, facts only).
select 'phone ' || dense_rank() over (order by r.user_id) as phone,
       r.data,
       coalesce(nullif(btrim(s.winery || ' ' || s.name), ''), '') as added
from public.scan_reports r
left join public.shared_wines s
  on s.owner = r.user_id and s.key = r.data->>'chosen' and r.data->>'outcome' = 'private'
order by r.received_at;
