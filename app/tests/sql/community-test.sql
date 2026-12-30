-- Local check of community.sql: a plain PostgreSQL, then supabase-stub.sql, schema.sql, community.sql, this file.
\set ON_ERROR_STOP 1
\set A '00000000-0000-0000-0000-00000000000a'
\set B '00000000-0000-0000-0000-00000000000b'
\set C '00000000-0000-0000-0000-00000000000c'
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, false) $$;
-- Each user: a profile, a private wine, a tasting with a note, place and people.
set role authenticated;
select pg_temp.as_user(:'A');
insert into public.profiles (name, friends_see) values ('Ana', 'notes');
select public.push_records('[{"kind":"wines","id":"p:aaa","data":{"key":"p:aaa","name":"Liber Pater","winery":"Ippolito 1845"},"updated_at":"2026-12-20T10:00:00Z"},
 {"kind":"tastings","id":"t1","data":{"wineKey":"p:aaa","year":2021,"rating":4.5,"date":"2026-12-20","notes":"Great with pasta","place":"Home","people":"Dana"},"updated_at":"2026-12-20T10:00:00Z"},
 {"kind":"tastings","id":"t2","data":{"wineKey":"x:101463","year":2019,"rating":4,"date":"2026-12-21"},"updated_at":"2026-12-21T10:00:00Z"}]'::jsonb);
insert into public.shared_wines (key, name, winery, country, region, type) values ('p:aaa', 'Liber Pater', 'Ippolito 1845', 'Italy', 'Cirò', 'Red');
insert into public.shared_wines (key, barcodes) values ('x:101463', '{7891234567895}');
select pg_temp.as_user(:'B');
insert into public.profiles (name, friends_see) values ('Ben', 'stars');
select public.push_records('[{"kind":"tastings","id":"t9","data":{"wineKey":"x:101463","year":2019,"rating":3.5,"date":"2026-12-22","notes":"secret"},"updated_at":"2026-12-22T10:00:00Z"}]'::jsonb);
select pg_temp.as_user(:'C');
insert into public.profiles (name, share_wines) values ('Cy', false);
insert into public.shared_wines (key, name, winery) values ('p:ccc', 'Hidden', 'Cy wines');

\echo '--- shared list seen by anyone (C turned sharing off, so Cy''s wine is absent; no owners shown)'
reset role; set role anon; select pg_temp.as_user('');
select id like 's:%' or id like 'x:%' as ok_id, name, winery, barcodes, mine from public.shared_wine_list() order by name;
\echo '--- anon cannot read tables directly'
do $$ begin perform 1 from public.shared_wines; raise exception 'FAIL: anon read shared_wines'; exception when insufficient_privilege then raise notice 'ok: anon blocked'; end $$;

reset role; set role authenticated;
\echo '--- B sees no tastings of A before being friends'
select pg_temp.as_user(:'B'); select count(*) as b_sees_before from public.friend_tastings();
\echo '--- B cannot read A''s records directly'
select count(*) as b_reads_a_records from public.records where user_id = :'A';
\echo '--- B asks A; still nothing until A accepts'
select public.ask_friend(:'A'); select count(*) as after_ask from public.friend_tastings();
select pg_temp.as_user(:'A'); select name, state from public.my_friends();
select public.answer_friend(:'B', true);
select pg_temp.as_user(:'B'); select name, state from public.my_friends();
\echo '--- B now sees A''s tastings: stars and notes (A chose notes), never place/people; private wine by hashed id'
select friend_name, wine_key like 's:%' as hashed, wine_name, winery, year, rating, notes from public.friend_tastings() order by date;
\echo '--- A sees B''s tastings: stars only (B chose stars)'
select pg_temp.as_user(:'A'); select friend_name, wine_key, rating, notes from public.friend_tastings();
\echo '--- the hashed id matches the shared list id'
select (select wine_key from public.friend_tastings() limit 0) is null as x;
select pg_temp.as_user(:'B');
select (select id from public.shared_wine_list() where name = 'Liber Pater') = (select wine_key from public.friend_tastings() where wine_name = 'Liber Pater') as same_id;
\echo '--- C (not a friend) sees nothing; cannot fake a friendship row'
select pg_temp.as_user(:'C'); select count(*) as c_sees from public.friend_tastings();
do $$ begin insert into public.friends values ('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000a', 'ok'); raise exception 'FAIL: direct insert'; exception when insufficient_privilege then raise notice 'ok: friends table locked'; end $$;
\echo '--- C answering a request nobody made changes nothing'
select public.answer_friend(:'A', true); select count(*) as c_sees_after from public.friend_tastings();
\echo '--- A switches to nothing: B sees none'
select pg_temp.as_user(:'A'); update public.profiles set friends_see = 'nothing' where user_id = :'A';
select pg_temp.as_user(:'B'); select count(*) as b_sees_when_nothing from public.friend_tastings();
\echo '--- unfriend'
select pg_temp.as_user(:'A'); update public.profiles set friends_see = 'stars' where user_id = :'A';
select public.remove_friend(:'B');
select pg_temp.as_user(:'B'); select count(*) as after_unfriend from public.friend_tastings(), (select 1) x;
\echo '--- scan reports: own only'
select pg_temp.as_user(:'A'); insert into public.scan_reports (id, data) values ('s1', '{"read":"LIBER PATER"}');
select pg_temp.as_user(:'B'); select count(*) as b_sees_a_scans from public.scan_reports;
\echo '--- a user cannot write a shared wine as someone else'
do $$ begin insert into public.shared_wines (owner, key, name) values ('00000000-0000-0000-0000-00000000000a', 'p:fake', 'x'); raise exception 'FAIL: spoof'; exception when insufficient_privilege then raise notice 'ok: spoof blocked'; end $$;
\echo '--- feedback: anyone can send, nobody can read through the app, nobody can send as someone else'
reset role; set role anon; select pg_temp.as_user('');
insert into public.feedback (message, screen) values ('stuck on the vintage', '/wine/x:1');
do $$ begin perform 1 from public.feedback; raise exception 'FAIL: anon read feedback'; exception when insufficient_privilege then raise notice 'ok: anon cannot read'; end $$;
reset role; set role authenticated; select pg_temp.as_user(:'B');
insert into public.feedback (message) values ('from Ben');
do $$ begin insert into public.feedback (user_id, message) values ('00000000-0000-0000-0000-00000000000a', 'fake'); raise exception 'FAIL: spoof'; exception when insufficient_privilege then raise notice 'ok: cannot send as another'; end $$;
do $$ begin perform 1 from public.feedback; raise exception 'FAIL: user read feedback'; exception when insufficient_privilege then raise notice 'ok: user cannot read'; end $$;
reset role;
select count(*) as feedback_rows, count(user_id) as signed from public.feedback;
\echo '--- suggested wines: anyone suggests, the same wine twice is one row, junk is refused, they join the shared list'
reset role; set role anon; select pg_temp.as_user('');
select public.suggest_wine('Psagot Edom', 'Psagot', 'Israel', 'Judean Hills', 'Red', '{Merlot,"Cabernet Sauvignon",""}') like 's:%' as anon_ok;
select public.suggest_wine('  psagot edom ', 'PSAGOT', 'Israel', '', 'Red', '{}') = public.suggest_wine('Psagot Edom', 'Psagot', '', '', '', '{}') as same_wine_same_id;
select public.suggest_wine('x', 'Nobody', '', '', '', '{}') is null as too_short_refused;
select name, winery, grapes, mine from public.shared_wine_list() where name = 'Psagot Edom';
do $$ begin perform 1 from public.suggested_wines; raise exception 'FAIL: anon read suggested_wines'; exception when insufficient_privilege then raise notice 'ok: table closed'; end $$;
do $$ begin insert into public.suggested_wines (id, name) values ('s:x', 'Spam'); raise exception 'FAIL: direct insert'; exception when insufficient_privilege then raise notice 'ok: only through suggest_wine'; end $$;
reset role; set role authenticated; select pg_temp.as_user(:'B');
select public.suggest_wine('Tzuba Metzuda', 'Tzuba', 'Israel', '', 'Red', '{}') like 's:%' as user_ok;
reset role; update public.suggested_wines set shown = false where name = 'Tzuba Metzuda';
set role anon; select pg_temp.as_user('');
select count(*) = 0 as hidden_by_owner from public.shared_wine_list() where name = 'Tzuba Metzuda';
reset role;
select count(*) as suggested_rows from public.suggested_wines;

\echo '--- a wine someone adds reaches everyone only once another person backs it'
\set D '00000000-0000-0000-0000-00000000000d'
set role authenticated; select pg_temp.as_user(:'D');
insert into public.profiles (name) values ('Dee');
select count(*) = 0 as stranger_cannot_see from public.shared_wine_list() where name = 'Liber Pater';
select count(*) = 1 as barcode_of_list_wine_shown from public.shared_wine_list() where key = 'x:101463';
select pg_temp.as_user(:'A'); select count(*) = 1 as owner_sees from public.shared_wine_list() where name = 'Liber Pater';
select public.confirm_wine((select id from public.shared_wine_list() where name = 'Liber Pater'));
select pg_temp.as_user(:'D'); select count(*) = 0 as owner_confirm_not_enough from public.shared_wine_list() where name = 'Liber Pater';
select pg_temp.as_user(:'B'); select public.ask_friend(:'A'); select pg_temp.as_user(:'A'); select public.answer_friend(:'B', true);
select pg_temp.as_user(:'B'); select count(*) = 1 as friend_sees from public.shared_wine_list() where name = 'Liber Pater';
select public.confirm_wine((select id from public.shared_wine_list() where name = 'Liber Pater'));
select pg_temp.as_user(:'D'); select count(*) = 1 as shown_after_friend_confirms from public.shared_wine_list() where name = 'Liber Pater';
select public.confirm_wine('x:101463'); select public.confirm_wine('junk');
reset role; select count(*) = 2 as only_s_ids_kept from public.wine_confirms;
set role authenticated; select pg_temp.as_user(:'D');
do $$ begin perform 1 from public.wine_confirms; raise exception 'FAIL: read confirms'; exception when insufficient_privilege then raise notice 'ok: confirms closed'; end $$;
\echo '--- a suggestion made once waits; the owner can approve it'
select public.suggest_wine('Once Only', 'Lone', '', '', '', '{}') as once_id \gset
select count(*) = 0 as once_hidden from public.shared_wine_list() where name = 'Once Only';
reset role; insert into public.wine_approvals (id) values (:'once_id');
set role anon; select pg_temp.as_user('');
select count(*) = 1 as shown_after_approval from public.shared_wine_list() where name = 'Once Only';

\echo '--- AI reads: a daily limit per user and in total'
reset role; set role anon; select pg_temp.as_user('');
do $$ begin perform public.ai_take(3, 100); raise exception 'FAIL: anon took'; exception when insufficient_privilege then raise notice 'ok: anon refused'; end $$;
reset role; set role authenticated; select pg_temp.as_user(:'A');
select public.ai_take(3, 100) and public.ai_take(3, 100) and public.ai_take(3, 100) as three_allowed;
select public.ai_take(3, 100) = false as fourth_refused;
select pg_temp.as_user(:'B'); select public.ai_take(3, 4) as b_first_allowed;
select public.ai_take(3, 4) = false as total_reached;
do $$ begin perform 1 from public.ai_use; raise exception 'FAIL: read ai_use'; exception when insufficient_privilege then raise notice 'ok: ai_use closed'; end $$;
reset role;
