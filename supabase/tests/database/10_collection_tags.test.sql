-- =============================================================================
-- Tags on collection entries
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(4);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1010101-0000-0000-0000-000000000010', 'diez@example.com', '{"username":"diez_tags"}'),
  ('a2020202-0000-0000-0000-000000000020', 'veinte@example.com', '{"username":"veinte_tags"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a1010101-0000-0000-0000-000000000010","role":"authenticated"}';

select lives_ok(
  $$ insert into public.user_fragrances (user_id, fragrance_id, status, tags)
     select 'a1010101-0000-0000-0000-000000000010', id, 'owned', array['invierno', 'oficina-diaria']
     from public.fragrances where slug = 'ysl-y-edp' $$,
  'owners can tag collection entries');
select throws_ok(
  $$ update public.user_fragrances set tags = array['Con Mayúsculas']
     where user_id = 'a1010101-0000-0000-0000-000000000010' $$,
  '23514', null, 'invalid tags are rejected');
select throws_ok(
  $$ update public.user_fragrances
     set tags = array['a','b','c','d','e','f','g','h','i','j','k']
     where user_id = 'a1010101-0000-0000-0000-000000000010' $$,
  '23514', null, 'more than 10 tags are rejected');

-- Another user cannot change these tags (RLS: no rows updated).
set local request.jwt.claims = '{"sub":"a2020202-0000-0000-0000-000000000020","role":"authenticated"}';
update public.user_fragrances set tags = array['hackeado']
where user_id = 'a1010101-0000-0000-0000-000000000010';
select is(
  (select tags from public.user_fragrances where user_id = 'a1010101-0000-0000-0000-000000000010'),
  array['invierno', 'oficina-diaria']::text[],
  'nobody else can edit someone''s tags');

select * from finish();
rollback;
