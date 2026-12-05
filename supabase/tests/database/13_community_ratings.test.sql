-- =============================================================================
-- Community ratings: scale, rate/unrate, exact aggregates, Bayesian rankings
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(30);

-- Fixtures: three users, three fragrances from the seed.
insert into auth.users (id, email, raw_user_meta_data) values
  ('c1111111-0000-0000-0000-00000000c001', 'rate-1@example.com', '{"username":"rater_one"}'),
  ('c1111111-0000-0000-0000-00000000c002', 'rate-2@example.com', '{"username":"rater_two"}'),
  ('c1111111-0000-0000-0000-00000000c003', 'rate-3@example.com', '{"username":"rater_three"}');

create temp table ids as
select
  (select id from public.fragrances where slug = 'le-labo-santal-33-edp')   as a,
  (select id from public.fragrances where slug = 'byredo-mojave-ghost-edp') as b,
  (select id from public.fragrances where slug = 'diptyque-tam-dao-edt')   as c;
grant select on ids to authenticated, anon;

-- Start from a clean slate for these three fragrances.
delete from public.user_fragrances where fragrance_id in (select a from ids union select b from ids union select c from ids);

-- ------------------------------------------------------------------ scale
select throws_ok(
  $$ insert into public.user_fragrances (user_id, fragrance_id, status, rating)
     select 'c1111111-0000-0000-0000-00000000c001', a, 'owned', 0 from ids $$,
  '23514', null, '0 stars is not a valid rating');
select throws_ok(
  $$ insert into public.user_fragrances (user_id, fragrance_id, status, rating)
     select 'c1111111-0000-0000-0000-00000000c001', a, 'owned', 4.3 from ids $$,
  '23514', null, 'only steps of 0.5 are valid');

-- ------------------------------------------------------- rate as user 1
set local role authenticated;
set local request.jwt.claims = '{"sub":"c1111111-0000-0000-0000-00000000c001","role":"authenticated"}';

select lives_ok($$ select public.rate_fragrance((select a from ids), 4.5) $$,
  'a user can rate without adding to the collection');
select is((select status::text from public.user_fragrances
           where user_id = 'c1111111-0000-0000-0000-00000000c001' and fragrance_id = (select a from ids)),
  'tested', 'the rating lives in a hidden entry');
select throws_ok($$ select public.rate_fragrance((select a from ids), 5.5) $$,
  '22023', null, 'out-of-range ratings are refused by the server function');
select lives_ok($$ select public.rate_fragrance((select a from ids), 4) $$, 'a rating can be changed');
select is((select count(*)::int from public.user_fragrances
           where user_id = 'c1111111-0000-0000-0000-00000000c001' and fragrance_id = (select a from ids)),
  1, 'still one rating per user and fragrance');
select throws_ok(
  $$ update public.user_fragrances set rated_at = now() - interval '1 year'
     where user_id = 'c1111111-0000-0000-0000-00000000c001' $$,
  '42501', null, 'rated_at cannot be forged');
select throws_ok(
  $$ update public.fragrances set rating_sum = 1000 where id = (select a from ids) $$,
  '42501', null, 'aggregates cannot be written by users');

-- user 1 also rates B (5) and C (2.5)
select public.rate_fragrance((select b from ids), 5);
select public.rate_fragrance((select c from ids), 2.5);

-- ------------------------------------------------------- user 2 and 3
set local request.jwt.claims = '{"sub":"c1111111-0000-0000-0000-00000000c002","role":"authenticated"}';
select public.rate_fragrance((select a from ids), 5);
select public.rate_fragrance((select b from ids), 0.5);
-- User 2 cannot touch user 1's rating.
update public.user_fragrances set rating = 0.5
where user_id = 'c1111111-0000-0000-0000-00000000c001';

set local request.jwt.claims = '{"sub":"c1111111-0000-0000-0000-00000000c003","role":"authenticated"}';
select public.rate_fragrance((select a from ids), 4.5);
reset role;

select is((select rating from public.user_fragrances
           where user_id = 'c1111111-0000-0000-0000-00000000c001' and fragrance_id = (select a from ids)),
  4.0, 'other users cannot modify my rating');

-- ------------------------------------------------------------ aggregates
-- A: 4, 5, 4.5   B: 5, 0.5   C: 2.5
select is((select rating_count from public.fragrances where id = (select a from ids)), 3, 'A has 3 ratings');
select is((select rating_sum from public.fragrances where id = (select a from ids)), 13.5::numeric, 'A sum is 13.5');
select is((select rating_avg from public.fragrances where id = (select a from ids)), 4.50::numeric, 'A mean is 4.50');
select is((select rating_dist from public.fragrances where id = (select a from ids)),
  array[0,0,0,0,0,0,0,1,1,1], 'distribution keeps 4, 4.5 and 5 apart');
select is((select rating_avg from public.fragrances where id = (select b from ids)), 2.75::numeric, 'B mean is 2.75');

-- The incremental counters match a full recount.
create temp table before_recount as
  select id, rating_count, rating_sum, rating_avg, rating_dist, diary_count from public.fragrances
  where id in (select a from ids union select b from ids union select c from ids);
select public.recompute_fragrance_rating_stats(id) from before_recount;
select is(
  (select count(*)::int from before_recount r join public.fragrances f using (id)
   where (r.rating_count, r.rating_sum, r.rating_avg, r.rating_dist, r.diary_count)
       = (f.rating_count, f.rating_sum, f.rating_avg, f.rating_dist, f.diary_count)),
  3, 'incremental aggregates equal a full recount');

-- ------------------------------------------------------------- unrating
set local role authenticated;
set local request.jwt.claims = '{"sub":"c1111111-0000-0000-0000-00000000c001","role":"authenticated"}';
select public.rate_fragrance((select c from ids), null);
reset role;
select is((select count(*)::int from public.user_fragrances
           where user_id = 'c1111111-0000-0000-0000-00000000c001' and fragrance_id = (select c from ids)),
  0, 'removing the only rating removes the hidden entry');
select is((select rating_count from public.fragrances where id = (select c from ids)), 0, 'C has no ratings');
select is((select rating_avg from public.fragrances where id = (select c from ids)), null,
  'an unrated fragrance has no mean (no invented score)');

-- A collection entry keeps existing when its rating is removed.
update public.user_fragrances set status = 'owned'
where user_id = 'c1111111-0000-0000-0000-00000000c001' and fragrance_id = (select b from ids);
set local role authenticated;
set local request.jwt.claims = '{"sub":"c1111111-0000-0000-0000-00000000c001","role":"authenticated"}';
select public.rate_fragrance((select b from ids), null);
reset role;
select is((select status::text from public.user_fragrances
           where user_id = 'c1111111-0000-0000-0000-00000000c001' and fragrance_id = (select b from ids)),
  'owned', 'unrating keeps the collection entry');

-- ---------------------------------------------------------- activity
select is((select count(*)::int from public.activity_events
           where actor_id = 'c1111111-0000-0000-0000-00000000c003' and type = 'rating'),
  1, 'a rating-only entry shows as a rating event');
select is((select count(*)::int from public.activity_events
           where actor_id = 'c1111111-0000-0000-0000-00000000c003' and type = 'diary_entry'),
  0, 'and not as "added to collection"');

-- ------------------------------------------------------------- Bayesian
select is(round(public.bayesian_rating(3, 5.0, 100, 3.5), 3), 3.544, 'A: 3 votes of 5.0 → 3.544');
select is(round(public.bayesian_rating(6000, 4.7, 100, 3.5), 3), 4.680, 'B: 6000 votes of 4.7 → 4.680');
select ok(public.bayesian_rating(6000, 4.7, 100, 3.5) > public.bayesian_rating(3, 5.0, 100, 3.5),
  'the consolidated fragrance ranks higher');
select is(public.bayesian_rating(0, null, 100, 3.5), null, 'no votes → no score');

-- ------------------------------------------------------------- rankings
set local role anon;
select ok(not exists (select 1 from public.fragrance_rankings('best', p_limit => 100) r
                      where r.fragrance_id = (select c from ids)),
  'unrated fragrances are not ranked');
-- Checked as an ordering (not "A is first") so it holds on a database with other ratings.
select ok(
  exists (select 1 from public.fragrance_rankings('popular', p_limit => 100) r
          where r.fragrance_id = (select a from ids) and r.votes = 3)
  and not exists (
    select 1 from (
      select votes, lag(votes) over (order by n) as prev
      from public.fragrance_rankings('popular', p_limit => 100)
           with ordinality r(fragrance_id, votes, average, score, total, n)) x
    where x.votes > x.prev),
  'popular: most ratings first');
select ok(exists (select 1 from public.fragrance_rankings('month') r where r.fragrance_id = (select a from ids)),
  'this month''s ranking uses ratings given this month');
select throws_ok($$ select * from public.fragrance_rankings('nope') $$, '22023', null,
  'unknown ranking kinds are refused');
reset role;

select * from finish();
rollback;
