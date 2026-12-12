-- =============================================================================
-- Demo content v2: provenance, separate aggregates, generator, panel
-- (supabase/migrations/20261229100000_demo_content_v2.sql)
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

-- Accounts: one real, one demo, one test, one admin.
insert into auth.users (id, email, raw_user_meta_data) values
  ('e7777777-0000-0000-0000-0000000000a1', 'v2-real@example.com', '{"username":"v2_real"}'),
  ('e7777777-0000-0000-0000-0000000000a2', 'v2-demo@demo.scentlog.invalid', '{"username":"v2_demo"}'),
  ('e7777777-0000-0000-0000-0000000000a3', 'v2-test@example.com', '{"username":"v2_test"}'),
  ('e7777777-0000-0000-0000-0000000000a4', 'v2-admin@example.com', '{"username":"v2_admin"}');
update public.profiles set is_demo = true where id = 'e7777777-0000-0000-0000-0000000000a2';
update public.profiles set is_test = true where id = 'e7777777-0000-0000-0000-0000000000a3';
update public.profiles set is_admin = true where id = 'e7777777-0000-0000-0000-0000000000a4';

select throws_ok(
  $$ update public.profiles set is_test = true where id = 'e7777777-0000-0000-0000-0000000000a2' $$,
  '23514', null, 'an account cannot be demo and test at once');

set local role authenticated;
set local request.jwt.claims = '{"sub":"e7777777-0000-0000-0000-0000000000a3","role":"authenticated"}';
select throws_ok(
  $$ update public.profiles set is_test = false where id = 'e7777777-0000-0000-0000-0000000000a3' $$,
  '42501', null, 'users cannot change the test flag');
reset role;

-- Two fragrances without real ratings, to measure deltas from zero. With the
-- demo content loaded every fragrance has demo ratings: clear theirs (inside
-- this test's transaction, which is rolled back).
create temp table fr on commit drop as
  select id from public.fragrances where rating_count = 0
  order by demo_rating_count, slug limit 2;
delete from public.user_fragrances uf
using public.profiles p
where p.id = uf.user_id and p.is_demo and uf.fragrance_id in (select id from fr);
create temp table base on commit drop as select public.community_mean_rating() as c;

-- Real 4, demo 1, test 2 on the first fragrance.
insert into public.user_fragrances (user_id, fragrance_id, status, rating)
select u, (select id from fr order by id limit 1), 'tested', r
from (values ('e7777777-0000-0000-0000-0000000000a1'::uuid, 4.0),
             ('e7777777-0000-0000-0000-0000000000a2'::uuid, 1.0),
             ('e7777777-0000-0000-0000-0000000000a3'::uuid, 2.0)) v(u, r);

select is(
  (select array[rating_count, rating_avg, diary_count]::numeric[] from public.fragrances
   where id = (select id from fr order by id limit 1)),
  array[1, 4.00, 1]::numeric[], 'the community aggregates count only the real account');
select is(
  (select array[demo_rating_count, demo_rating_avg, demo_entry_count]::numeric[] from public.fragrances
   where id = (select id from fr order by id limit 1)),
  array[1, 1.00, 1]::numeric[], 'the demo rating goes to the demo aggregates');
select is(
  (select rating_dist[8] + rating_dist[2] + rating_dist[4] from public.fragrances
   where id = (select id from fr order by id limit 1)),
  1, 'the distribution counts only the real rating');

-- Recount from scratch agrees with the O(1) deltas.
create temp table snap on commit drop as
  select rating_count, rating_sum, rating_dist, demo_rating_count, demo_rating_sum, diary_count
  from public.fragrances where id = (select id from fr order by id limit 1);
select public.recompute_fragrance_rating_stats((select id from fr order by id limit 1));
select is(
  (select row(rating_count, rating_sum, rating_dist, demo_rating_count, demo_rating_sum, diary_count)::text
   from public.fragrances where id = (select id from fr order by id limit 1)),
  (select row(rating_count, rating_sum, rating_dist, demo_rating_count, demo_rating_sum, diary_count)::text
   from snap),
  'the full recount matches the incremental aggregates');

-- Demo changes move only the demo aggregates.
update public.user_fragrances set rating = 3.0
where user_id = 'e7777777-0000-0000-0000-0000000000a2' and fragrance_id = (select id from fr order by id limit 1);
select is(
  (select array[rating_avg, demo_rating_avg] from public.fragrances
   where id = (select id from fr order by id limit 1)),
  array[4.00, 3.00]::numeric[], 'changing a demo rating leaves the community mean alone');

-- Rankings: only the real vote.
select is(
  (select votes from public.fragrance_rankings('popular', null, null, null, null, 100, 0)
   where fragrance_id = (select id from fr order by id limit 1)),
  1, 'all-time rankings count real votes only');
select is(
  (select votes from public.fragrance_rankings('month', null, null, null, null, 100, 0)
   where fragrance_id = (select id from fr order by id limit 1)),
  1, 'period rankings count real votes only');

-- A demo-only fragrance never enters the community rankings.
insert into public.user_fragrances (user_id, fragrance_id, status, rating)
values ('e7777777-0000-0000-0000-0000000000a2', (select id from fr order by id desc limit 1), 'tested', 5);
select is(
  (select count(*)::int from public.fragrance_rankings('best', null, null, null, null, 100, 0)
   where fragrance_id = (select id from fr order by id desc limit 1)),
  0, 'a fragrance rated only by demo accounts is not ranked');
select is(
  (select rating_avg from public.fragrances where id = (select id from fr order by id desc limit 1)),
  null, 'and it has no community mean');

-- Demo seeds: historical dates and no feed flood; never for real accounts.
select set_config('scentlog.demo_seed', 'on', true);
insert into public.user_fragrances (user_id, fragrance_id, status, rating, rated_at)
select 'e7777777-0000-0000-0000-0000000000a2', id, 'tested', 4, '2026-10-01 12:00+00'
from public.fragrances f where f.rating_count = 0 and f.id not in (select id from fr) order by slug offset 5 limit 1;
insert into public.user_fragrances (user_id, fragrance_id, status, rating, rated_at)
select 'e7777777-0000-0000-0000-0000000000a1', id, 'tested', 2.5, '2026-10-01 12:00+00'
from public.fragrances f where f.rating_count = 0 and f.id not in (select id from fr) order by slug offset 6 limit 1;
select set_config('scentlog.demo_seed', 'off', true);

select is(
  (select rated_at from public.user_fragrances
   where user_id = 'e7777777-0000-0000-0000-0000000000a2' and rating = 4),
  '2026-10-01 12:00+00'::timestamptz, 'a demo seed keeps the historical rating date');
select isnt(
  (select rated_at from public.user_fragrances
   where user_id = 'e7777777-0000-0000-0000-0000000000a1' and rating = 2.5),
  '2026-10-01 12:00+00'::timestamptz, 'a real account always gets the real date');
select is(
  (select count(*)::int from public.activity_events ae
   join public.user_fragrances uf on uf.id = ae.user_fragrance_id
   where uf.user_id = 'e7777777-0000-0000-0000-0000000000a2' and uf.rating = 4),
  0, 'demo seeds do not flood the activity feed');
select is(
  (select count(*)::int from public.activity_events ae
   join public.user_fragrances uf on uf.id = ae.user_fragrance_id
   where uf.user_id = 'e7777777-0000-0000-0000-0000000000a1' and uf.rating = 2.5),
  1, 'real accounts keep their activity even if the flag is set');

-- Turning an account into demo moves its votes.
update public.profiles set is_demo = true where id = 'e7777777-0000-0000-0000-0000000000a1';
select is(
  (select array[rating_count, demo_rating_count] from public.fragrances
   where id = (select id from fr order by id limit 1)),
  array[0, 2], 'flagging an account as demo recounts its fragrances');
update public.profiles set is_demo = false where id = 'e7777777-0000-0000-0000-0000000000a1';

-- Generator (internal): only demo accounts, idempotent.
insert into public.demo_personas (profile_id, archetype, segments, reach)
values ('e7777777-0000-0000-0000-0000000000a2', 'test persona', '{designer}', 0.02);
create temp table run1 on commit drop as
  select public.demo_fill_ratings(40, 1) as n;
select ok((select n from run1) > 0, 'a batch adds demo ratings to fragrances that have none');
-- A full run fills what is missing; a second full run finds nothing to add.
select public.demo_fill_ratings(null, 0);
select is(public.demo_fill_ratings(null, 0), 0, 'running it again adds nothing');
select is(
  (select count(*)::int from public.user_fragrances uf
   join public.profiles p on p.id = uf.user_id
   where not p.is_demo and uf.created_at > now() - interval '1 minute' and uf.rating = 5),
  0, 'the generator never writes for real accounts');
select ok(
  (select bool_and(rating between 0.5 and 5 and rating * 2 = trunc(rating * 2))
   from public.user_fragrances where user_id = 'e7777777-0000-0000-0000-0000000000a2'),
  'generated ratings use the 0.5–5 scale');

set local role authenticated;
set local request.jwt.claims = '{"sub":"e7777777-0000-0000-0000-0000000000a1","role":"authenticated"}';
select throws_ok($$ select public.demo_fill_ratings(1, 1) $$, '42501', null,
  'users cannot run the generator directly');
select throws_ok($$ select public.admin_demo_coverage() $$, '42501', null,
  'non-admins cannot read the panel');
select is((select count(*)::int from public.demo_personas), 0, 'non-admins cannot read personas');
set local request.jwt.claims = '{"sub":"e7777777-0000-0000-0000-0000000000a4","role":"authenticated"}';
select ok((public.admin_demo_coverage() ->> 'demo_personas')::int >= 1, 'admins read the coverage');
reset role;

select * from finish();
rollback;
