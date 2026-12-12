-- =============================================================================
-- Wrapped: only the caller's own year, private entries included for them alone.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into public.brands (id, slug, name) values
  ('e2222222-0000-0000-0000-0000000000b1', 'wrap-test-maison', 'Wraptest Maison');
insert into public.fragrances (id, slug, brand_id, name, concentration) values
  ('e3333333-0000-0000-0000-0000000000c1', 'wrap-test-one', 'e2222222-0000-0000-0000-0000000000b1', 'Wrap One', 'edp'),
  ('e3333333-0000-0000-0000-0000000000c2', 'wrap-test-two', 'e2222222-0000-0000-0000-0000000000b1', 'Wrap Two', 'edp');
insert into auth.users (id, email, raw_user_meta_data) values
  ('e4444444-0000-0000-0000-0000000000a1', 'wrap1@example.com', '{"username":"wrap_test_1"}'),
  ('e4444444-0000-0000-0000-0000000000a2', 'wrap2@example.com', '{"username":"wrap_test_2"}');

insert into public.user_fragrances (user_id, fragrance_id, status, rating, is_private, added_on) values
  ('e4444444-0000-0000-0000-0000000000a1', 'e3333333-0000-0000-0000-0000000000c1', 'owned', 5, false, '2025-03-10'),
  ('e4444444-0000-0000-0000-0000000000a1', 'e3333333-0000-0000-0000-0000000000c2', 'owned', 3, true, '2025-07-01'),
  ('e4444444-0000-0000-0000-0000000000a2', 'e3333333-0000-0000-0000-0000000000c1', 'owned', 1, false, '2025-05-05');
insert into public.diary_logs (user_id, fragrance_id, worn_on) values
  ('e4444444-0000-0000-0000-0000000000a1', 'e3333333-0000-0000-0000-0000000000c1', '2025-07-03'),
  ('e4444444-0000-0000-0000-0000000000a1', 'e3333333-0000-0000-0000-0000000000c1', '2025-07-04'),
  ('e4444444-0000-0000-0000-0000000000a1', 'e3333333-0000-0000-0000-0000000000c1', '2024-12-31');

set local role anon;
select throws_ok($$ select public.wrapped_year(2025) $$, '42501', null, 'anon cannot ask for a year');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"e4444444-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((public.wrapped_year(2025)->>'added')::int, 2, 'counts the owner''s additions, private ones included');
select is((public.wrapped_year(2025)->>'wears')::int, 2, 'only wears inside the year');
select is((public.wrapped_year(2025)->'months'->>6)::int, 3, 'July: one addition and two wears (rating dates are set by the server)');
select is((public.wrapped_year(2025)->'most_worn'->0->>'id'), 'e3333333-0000-0000-0000-0000000000c1', 'most worn fragrance');
select is(public.wrapped_years(), array[2025, 2024], 'years with activity, newest first');
select ok(not (public.wrapped_year(2025)::text like '%e4444444-0000-0000-0000-0000000000a2%'), 'never includes anyone else');
reset role;

select ok(public.is_reserved_username('wrapped'), '"wrapped" cannot be a username');

select * from finish();
rollback;
