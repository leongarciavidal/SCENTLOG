-- =============================================================================
-- Social v2: feed scopes, reply notifications, taste profile privacy.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into public.brands (id, slug, name) values
  ('d2222222-0000-0000-0000-0000000000b1', 'soc-test-maison', 'Soctest Maison');
insert into public.fragrances (id, slug, brand_id, name, concentration) values
  ('d3333333-0000-0000-0000-0000000000c1', 'soc-test-one', 'd2222222-0000-0000-0000-0000000000b1', 'Soc One', 'edp'),
  ('d3333333-0000-0000-0000-0000000000c2', 'soc-test-two', 'd2222222-0000-0000-0000-0000000000b1', 'Soc Two', 'edp');

insert into auth.users (id, email, raw_user_meta_data) values
  ('d4444444-0000-0000-0000-0000000000a1', 'soc1@example.com', '{"username":"soc_test_1"}'),
  ('d4444444-0000-0000-0000-0000000000a2', 'soc2@example.com', '{"username":"soc_test_2"}'),
  ('d4444444-0000-0000-0000-0000000000a3', 'soc3@example.com', '{"username":"soc_test_3"}'),
  ('d4444444-0000-0000-0000-0000000000a4', 'soc4@example.com', '{"username":"soc_test_qa"}');
update public.profiles set is_test = true where id = 'd4444444-0000-0000-0000-0000000000a4';

-- a1 follows a2 (not a3).
insert into public.follows (follower_id, following_id) values
  ('d4444444-0000-0000-0000-0000000000a1', 'd4444444-0000-0000-0000-0000000000a2');

insert into public.user_fragrances (user_id, fragrance_id, status, rating, is_private) values
  ('d4444444-0000-0000-0000-0000000000a2', 'd3333333-0000-0000-0000-0000000000c1', 'owned', 4, false),
  ('d4444444-0000-0000-0000-0000000000a2', 'd3333333-0000-0000-0000-0000000000c2', 'owned', 5, true),
  ('d4444444-0000-0000-0000-0000000000a3', 'd3333333-0000-0000-0000-0000000000c1', 'owned', 3, false),
  ('d4444444-0000-0000-0000-0000000000a4', 'd3333333-0000-0000-0000-0000000000c1', 'owned', 2, false);

-- A review by a3; a1 comments, then a2 replies, then a3 (author) replies.
insert into public.reviews (id, user_id, fragrance_id, body) values
  ('d5555555-0000-0000-0000-0000000000e1', 'd4444444-0000-0000-0000-0000000000a3', 'd3333333-0000-0000-0000-0000000000c1', 'Nice.');
insert into public.review_comments (review_id, user_id, body, created_at) values
  ('d5555555-0000-0000-0000-0000000000e1', 'd4444444-0000-0000-0000-0000000000a1', 'Agree.', now() - interval '3 hours'),
  ('d5555555-0000-0000-0000-0000000000e1', 'd4444444-0000-0000-0000-0000000000a2', 'Me too.', now() - interval '2 hours'),
  ('d5555555-0000-0000-0000-0000000000e1', 'd4444444-0000-0000-0000-0000000000a3', 'Thanks!', now() - interval '1 hour');

-- ---------------------------------------------------------------- anon
set local role anon;
select throws_ok($$ select * from public.feed_events_v2('community') $$, '42501', null,
  'anon cannot read the feed RPC');
select throws_ok($$ select * from public.notification_replies() $$, '42501', null,
  'anon cannot read reply notifications');
select is((public.profile_taste('d4444444-0000-0000-0000-0000000000a2')->'statuses'->>'owned')::int, 1,
  'a taste profile seen by others counts public entries only');
reset role;

-- ---------------------------------------------------------------- a1
set local role authenticated;
set local request.jwt.claims = '{"sub":"d4444444-0000-0000-0000-0000000000a1","role":"authenticated"}';

select ok(
  exists (select 1 from public.feed_events_v2('following') where actor_id = 'd4444444-0000-0000-0000-0000000000a2'),
  'following feed includes people you follow');
select ok(
  not exists (select 1 from public.feed_events_v2('following') where actor_id = 'd4444444-0000-0000-0000-0000000000a3'),
  'following feed excludes people you do not follow');
select ok(
  exists (select 1 from public.feed_events_v2('community') where actor_id = 'd4444444-0000-0000-0000-0000000000a3'),
  'community feed includes everyone authentic');
select ok(
  not exists (select 1 from public.feed_events_v2('community') where actor_id = 'd4444444-0000-0000-0000-0000000000a4'),
  'community feed excludes test accounts');
select ok(
  not exists (select 1 from public.feed_events_v2('community') where fragrance_id = 'd3333333-0000-0000-0000-0000000000c2'),
  'private diary entries never reach the feed');
select ok(
  not exists (select 1 from public.feed_events_v2('community', '{review}') where type <> 'review'),
  'kind filter keeps only the requested activity');
select is(
  (select array_agg(actor_username order by created_at) from public.notification_replies()),
  array['soc_test_2', 'soc_test_3'],
  'replies: later comments by others on a review you commented on');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d4444444-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((public.profile_taste('d4444444-0000-0000-0000-0000000000a2')->'statuses'->>'owned')::int, 2,
  'the owner sees private entries in their own taste profile');
reset role;

select * from finish();
rollback;
