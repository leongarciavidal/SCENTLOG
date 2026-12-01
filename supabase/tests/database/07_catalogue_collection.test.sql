-- =============================================================================
-- Catalogue metadata and collection quantity / bottle sizes
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

-- Catalogue loaded by the generated migration ---------------------------------
select ok((select count(*) from public.fragrances) >= 500, 'catalogue has at least 500 fragrances');
select is(
  (select count(*)::int from (
     select brand_id, public.normalize_search(name), concentration
     from public.fragrances group by 1, 2, 3 having count(*) > 1) d),
  0, 'no duplicate editions (brand + name + concentration)');
select is((select count(*)::int from public.brands where segment is null), 0, 'every brand has a segment');
select ok(
  (select parent_id is not null from public.fragrances where slug = 'ysl-y-edp'),
  'Y EDP is linked to its original edition');
select ok(
  (select search_text like '%eau de parfum%' from public.fragrances where slug = 'ysl-y-edp'),
  'search text includes the concentration');

-- Constraints --------------------------------------------------------------------
insert into public.brands (id, slug, name, segment)
values ('99999999-0000-0000-0000-000000000007', 'house-seven', 'House Seven', 'niche');
select throws_ok(
  $$ insert into public.fragrances (slug, brand_id, name, concentration, accords)
     values ('house-seven-x-edp', '99999999-0000-0000-0000-000000000007', 'X', 'edp', array['not-an-accord']) $$,
  '23514', null, 'unknown accords are rejected');
select throws_ok(
  $$ update public.brands set segment = 'luxury' where slug = 'house-seven' $$,
  '23514', null, 'unknown segments are rejected');

-- Collection: quantity and sizes, written by the owner through RLS --------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('77777777-aaaa-aaaa-aaaa-777777777777', 'siete@example.com', '{"username":"siete"}'),
  ('88888888-bbbb-bbbb-bbbb-888888888888', 'ocho@example.com', '{"username":"ocho"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"77777777-aaaa-aaaa-aaaa-777777777777","role":"authenticated"}';

select lives_ok(
  $$ insert into public.user_fragrances (user_id, fragrance_id, status, quantity, bottle_sizes_ml)
     select '77777777-aaaa-aaaa-aaaa-777777777777', id, 'owned', 2, array[200, 60]
     from public.fragrances where slug = 'ysl-y-edp' $$,
  'owner adds two bottles of one fragrance as a single entry');
select is(
  (select quantity::int from public.user_fragrances where user_id = '77777777-aaaa-aaaa-aaaa-777777777777'),
  2, 'quantity is stored');
select throws_ok(
  $$ insert into public.user_fragrances (user_id, fragrance_id, status, quantity)
     select '77777777-aaaa-aaaa-aaaa-777777777777', id, 'owned', 1
     from public.fragrances where slug = 'ysl-y-edp' $$,
  '23505', null, 'the same fragrance cannot be added twice (use quantity)');
select throws_ok(
  $$ update public.user_fragrances set bottle_sizes_ml = array[100, 100, 100]
     where user_id = '77777777-aaaa-aaaa-aaaa-777777777777' $$,
  '23514', null, 'more bottle sizes than units is rejected');
select throws_ok(
  $$ update public.user_fragrances set quantity = 0
     where user_id = '77777777-aaaa-aaaa-aaaa-777777777777' $$,
  '23514', null, 'quantity must be at least 1');
select throws_ok(
  $$ insert into public.user_fragrances (user_id, fragrance_id, status)
     select '88888888-bbbb-bbbb-bbbb-888888888888', id, 'owned'
     from public.fragrances where slug = 'nautica-voyage-edt' $$,
  '42501', null, 'nobody can add fragrances to another user''s collection');
select throws_ok(
  $$ update public.fragrances set accords = array['woody'] where slug = 'nautica-voyage-edt' $$,
  '42501', null, 'regular users cannot edit catalogue data');

select * from finish();
rollback;
