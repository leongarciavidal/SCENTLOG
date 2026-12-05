-- =============================================================================
-- Demo accounts: flagged by the team only, and removable without touching
-- real users (see supabase/demo/ and docs/contenido-demo.md)
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

select has_column('public', 'profiles', 'is_demo', 'profiles have a demo flag');
select col_default_is('public', 'profiles', 'is_demo', 'false', 'the flag is off by default');

insert into auth.users (id, email, raw_user_meta_data) values
  ('f6666666-0000-0000-0000-0000000000a1', 'demo-real@example.com', '{"username":"demo_test_real"}'),
  ('f6666666-0000-0000-0000-0000000000a2', 'demo-fake@demo.scentlog.invalid', '{"username":"demo_test_fake"}');

select is(
  (select is_demo from public.profiles where id = 'f6666666-0000-0000-0000-0000000000a1'),
  false, 'new sign-ups are never demo accounts');

-- Users cannot mark themselves (or anyone) as demo, nor remove the flag.
set local role authenticated;
set local request.jwt.claims = '{"sub":"f6666666-0000-0000-0000-0000000000a1","role":"authenticated"}';
select throws_ok(
  $$ update public.profiles set is_demo = true where id = 'f6666666-0000-0000-0000-0000000000a1' $$,
  '42501', null, 'users cannot set the demo flag');
reset role;

update public.profiles set is_demo = true where id = 'f6666666-0000-0000-0000-0000000000a2';

set local role authenticated;
set local request.jwt.claims = '{"sub":"f6666666-0000-0000-0000-0000000000a2","role":"authenticated"}';
select throws_ok(
  $$ update public.profiles set is_demo = false where id = 'f6666666-0000-0000-0000-0000000000a2' $$,
  '42501', null, 'demo accounts cannot clear the flag');
reset role;

-- Both rate the same perfume; the demo account also reviews it.
create temp table frag on commit drop as
  select id, rating_count, review_count from public.fragrances order by slug limit 1;

insert into public.user_fragrances (user_id, fragrance_id, status, rating)
select u, (select id from frag), 'tested', r
from (values ('f6666666-0000-0000-0000-0000000000a1'::uuid, 4.0),
             ('f6666666-0000-0000-0000-0000000000a2'::uuid, 1.0)) v(u, r);
insert into public.reviews (user_id, fragrance_id, body)
values ('f6666666-0000-0000-0000-0000000000a2', (select id from frag), 'Demo review');

select is(
  (select f.rating_count - frag.rating_count from public.fragrances f, frag where f.id = frag.id),
  2, 'demo ratings count through the normal triggers');

-- The removal used by supabase/demo/remove-demo.sql.
delete from auth.users u
using public.profiles p
where p.id = u.id and p.is_demo and u.email like '%@demo.scentlog.invalid';

select is(
  (select count(*)::int from public.profiles where id = 'f6666666-0000-0000-0000-0000000000a2'),
  0, 'removal deletes the demo account');
select is(
  (select count(*)::int from public.user_fragrances where user_id = 'f6666666-0000-0000-0000-0000000000a1'),
  1, 'real users keep their ratings');
select is(
  (select f.rating_count - frag.rating_count from public.fragrances f, frag where f.id = frag.id),
  1, 'the community rating drops the demo rating');
select is(
  (select f.review_count - frag.review_count from public.fragrances f, frag where f.id = frag.id),
  0, 'the review count drops the demo review');

select * from finish();
rollback;
