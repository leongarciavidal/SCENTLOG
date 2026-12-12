-- =============================================================================
-- Discover v2: signals count authentic public activity only; wear votes;
-- recommendations from the caller's own taste.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into public.brands (id, slug, name, country) values
  ('c2222222-0000-0000-0000-0000000000b1', 'disc-test-maison', 'Disctest Maison', 'IS');
insert into public.fragrances (id, slug, brand_id, name, concentration, accords) values
  ('c3333333-0000-0000-0000-0000000000c1', 'disc-test-one', 'c2222222-0000-0000-0000-0000000000b1', 'Disc One', 'edp', '{woody,amber}'),
  ('c3333333-0000-0000-0000-0000000000c2', 'disc-test-two', 'c2222222-0000-0000-0000-0000000000b1', 'Disc Two', 'edp', '{woody,amber}'),
  ('c3333333-0000-0000-0000-0000000000c3', 'disc-test-three', 'c2222222-0000-0000-0000-0000000000b1', 'Disc Three', 'edp', '{woody}'),
  ('c3333333-0000-0000-0000-0000000000c4', 'disc-test-four', 'c2222222-0000-0000-0000-0000000000b1', 'Disc Four', 'edp', '{woody,amber}');

insert into auth.users (id, email, raw_user_meta_data) values
  ('c4444444-0000-0000-0000-0000000000a1', 'disc1@example.com', '{"username":"disc_test_1"}'),
  ('c4444444-0000-0000-0000-0000000000a2', 'disc2@example.com', '{"username":"disc_test_2"}'),
  ('c4444444-0000-0000-0000-0000000000a3', 'disc3@example.com', '{"username":"disc_test_3"}'),
  ('c4444444-0000-0000-0000-0000000000a4', 'disc4@demo.scentlog.invalid', '{"username":"disc_test_demo"}');
update public.profiles set is_demo = true where id = 'c4444444-0000-0000-0000-0000000000a4';

-- Two authentic public entries, one private, one demo.
insert into public.user_fragrances (user_id, fragrance_id, status, rating, is_private) values
  ('c4444444-0000-0000-0000-0000000000a1', 'c3333333-0000-0000-0000-0000000000c1', 'owned', 4.5, false),
  ('c4444444-0000-0000-0000-0000000000a2', 'c3333333-0000-0000-0000-0000000000c1', 'owned', 4, false),
  ('c4444444-0000-0000-0000-0000000000a3', 'c3333333-0000-0000-0000-0000000000c1', 'owned', 5, true),
  ('c4444444-0000-0000-0000-0000000000a4', 'c3333333-0000-0000-0000-0000000000c1', 'owned', 5, false);

set local role anon;
select is(
  (select (x->>'n')::int from jsonb_array_elements(public.discover_signals(24)->'week') x
   where x->>'id' = 'c3333333-0000-0000-0000-0000000000c1'),
  2, 'popular this week counts distinct authentic public actors only (no private, no demo)');
select is(
  (select (x->>'n')::int from jsonb_array_elements(public.discover_signals(24)->'collected') x
   where x->>'id' = 'c3333333-0000-0000-0000-0000000000c1'),
  2, 'most collected ignores private and demo collections');
select ok(
  not (public.discover_signals(24)::text like '%c4444444%'),
  'signals never reveal who did what');
reset role;

-- Wear votes.
insert into public.reviews (user_id, fragrance_id, body, seasons, times) values
  ('c4444444-0000-0000-0000-0000000000a1', 'c3333333-0000-0000-0000-0000000000c1', 'Warm.', '{winter,autumn}', '{night}'),
  ('c4444444-0000-0000-0000-0000000000a2', 'c3333333-0000-0000-0000-0000000000c1', 'Cosy.', '{winter}', '{night,day}'),
  ('c4444444-0000-0000-0000-0000000000a4', 'c3333333-0000-0000-0000-0000000000c1', 'Demo.', '{summer}', '{}');

select throws_ok(
  $$ update public.reviews set seasons = '{monsoon}' where user_id = 'c4444444-0000-0000-0000-0000000000a1' $$,
  '23514', null, 'unknown seasons are rejected');
select throws_ok(
  $$ update public.reviews set times = '{noon}' where user_id = 'c4444444-0000-0000-0000-0000000000a1' $$,
  '23514', null, 'unknown times of day are rejected');

set local role anon;
select ok(
  'c3333333-0000-0000-0000-0000000000c1' in (select public.fragrances_for_wear('winter', null)),
  'two agreeing authentic reviewers make it a winter fragrance');
select ok(
  'c3333333-0000-0000-0000-0000000000c1' not in (select public.fragrances_for_wear('summer', null)),
  'a demo vote alone does not count');
select ok(
  'c3333333-0000-0000-0000-0000000000c1' in (select public.fragrances_for_wear('winter', 'night')),
  'season and time filters combine');
select is(
  (select voters from public.fragrance_wear_votes('c3333333-0000-0000-0000-0000000000c1')),
  2, 'wear votes count authentic reviewers only');
select is(
  (public.fragrance_review_insights('c3333333-0000-0000-0000-0000000000c1')->'wear'->>'winter')::int,
  2, 'review insights: wear votes from authentic reviewers only');
select is(
  (public.fragrance_review_insights('c3333333-0000-0000-0000-0000000000c1')->'spread'->>'n')::int,
  2, 'review insights: rating spread ignores private and demo ratings');
select throws_ok(
  $$ select * from public.recommend_fragrances(5) $$,
  '42501', null, 'anonymous visitors cannot ask for recommendations');
reset role;

-- Recommendations: user 1 likes three fragrances.
insert into public.user_fragrances (user_id, fragrance_id, status, rating) values
  ('c4444444-0000-0000-0000-0000000000a1', 'c3333333-0000-0000-0000-0000000000c2', 'tested', 4),
  ('c4444444-0000-0000-0000-0000000000a1', 'c3333333-0000-0000-0000-0000000000c3', 'tested', 4.5);

set local role authenticated;
set local request.jwt.claims = '{"sub":"c4444444-0000-0000-0000-0000000000a1","role":"authenticated"}';
select ok(
  not exists (select 1 from public.recommend_fragrances(24) r
              where r.fragrance_id in ('c3333333-0000-0000-0000-0000000000c1',
                                       'c3333333-0000-0000-0000-0000000000c2',
                                       'c3333333-0000-0000-0000-0000000000c3')),
  'never recommends what the user already logged');
set local request.jwt.claims = '{"sub":"c4444444-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is(
  (select count(*)::int from public.recommend_fragrances(24)),
  0, 'fewer than three liked fragrances: no recommendations');

select * from finish();
rollback;
