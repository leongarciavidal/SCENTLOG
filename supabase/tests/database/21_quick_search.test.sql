-- =============================================================================
-- Quick Log search: exact, partial, typo-tolerant, ranked and capped
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

insert into public.brands (id, slug, name) values
  ('b2222222-0000-0000-0000-0000000000b1', 'quick-test-maison', 'Quicktest Maison');
insert into public.fragrances (id, slug, brand_id, name, concentration) values
  ('b3333333-0000-0000-0000-0000000000c1', 'quick-test-velours-edp', 'b2222222-0000-0000-0000-0000000000b1', 'Zephyrine Velours', 'edp'),
  ('b3333333-0000-0000-0000-0000000000c2', 'quick-test-absolu-edp', 'b2222222-0000-0000-0000-0000000000b1', 'Absolu Zephyrine', 'edp');

set local role anon;

select is(
  (select name from public.quick_search_fragrances('zephyrine velours') limit 1),
  'Zephyrine Velours', 'exact name ranks first');

select is(
  (select name from public.quick_search_fragrances('zephyrine quicktest') limit 1),
  'Zephyrine Velours', 'name + brand: the name that starts with the query ranks first');

select ok(
  exists (select 1 from public.quick_search_fragrances('zefyrine velour') where name = 'Zephyrine Velours'),
  'small typos still find the fragrance');

select ok(
  exists (select 1 from public.quick_search_fragrances('ZÉPHYRINE') where name = 'Absolu Zephyrine'),
  'case and accents are ignored');

select is(
  (select count(*)::int from public.quick_search_fragrances('z')),
  0, 'one character returns nothing');

select ok(
  (select count(*) from public.quick_search_fragrances('e', 100)) <= 20,
  'results are capped at 20');

select is(
  (select brand_name from public.quick_search_fragrances('zephyrine velours') limit 1),
  'Quicktest Maison', 'returns the brand name');

select * from finish();
rollback;
