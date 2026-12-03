-- =============================================================================
-- Brand profiles: brand_profile() figures match the data, privately owned
-- entries are not counted, and visitors can call it
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into public.brands (id, slug, name, country) values
  ('b1111111-0000-0000-0000-0000000000b1', 'test-house', 'Test House', 'FR');
insert into public.fragrances (id, brand_id, slug, name, concentration, release_year, gender, accords) values
  ('f1111111-0000-0000-0000-0000000000f1', 'b1111111-0000-0000-0000-0000000000b1', 'test-house-one-edp', 'One', 'edp', 2010, 'unisex', '{woody,amber}'),
  ('f1111111-0000-0000-0000-0000000000f2', 'b1111111-0000-0000-0000-0000000000b1', 'test-house-one-parfum', 'One', 'parfum', 2015, 'unisex', '{woody}'),
  ('f1111111-0000-0000-0000-0000000000f3', 'b1111111-0000-0000-0000-0000000000b1', 'test-house-two-edt', 'Two', 'edt', null, null, '{}');
update public.fragrances set parent_id = 'f1111111-0000-0000-0000-0000000000f1'
where id = 'f1111111-0000-0000-0000-0000000000f2';

insert into auth.users (id, email, raw_user_meta_data) values
  ('c1111111-0000-0000-0000-0000000000c1', 'bp-1@example.com', '{"username":"bp_one"}'),
  ('c1111111-0000-0000-0000-0000000000c2', 'bp-2@example.com', '{"username":"bp_two"}'),
  ('c1111111-0000-0000-0000-0000000000c3', 'bp-3@example.com', '{"username":"bp_three"}');
insert into public.user_fragrances (user_id, fragrance_id, status, rating, is_private) values
  ('c1111111-0000-0000-0000-0000000000c1', 'f1111111-0000-0000-0000-0000000000f1', 'owned', 4, false),
  ('c1111111-0000-0000-0000-0000000000c1', 'f1111111-0000-0000-0000-0000000000f2', 'owned', 5, false),
  ('c1111111-0000-0000-0000-0000000000c2', 'f1111111-0000-0000-0000-0000000000f1', 'owned', 3, false),
  ('c1111111-0000-0000-0000-0000000000c2', 'f1111111-0000-0000-0000-0000000000f3', 'wishlist', null, false),
  ('c1111111-0000-0000-0000-0000000000c3', 'f1111111-0000-0000-0000-0000000000f3', 'owned', 2, true);
insert into public.reviews (user_id, fragrance_id, body) values
  ('c1111111-0000-0000-0000-0000000000c1', 'f1111111-0000-0000-0000-0000000000f1', 'Lovely.');

set local role anon;
create temporary table p on commit drop as select public.brand_profile('test-house') as j;
grant select on p to anon;

select is((select (j->>'fragrance_count')::int from p), 3, 'counts the house''s fragrances');
select is((select (j->>'collection_entries')::int from p), 3, 'owned entries, not wishlist or private ones');
select is((select (j->>'collectors')::int from p), 2, 'different people who own something');
select is((select (j->>'review_count')::int from p), 1, 'reviews');
select is((select (j->>'rating_count')::int from p), 4, 'ratings (from the community counters)');
select is((select (j->>'rating_avg')::numeric from p), 3.50, 'average of every rating: (4+5+3+2)/4');
select is((select j->>'most_popular' from p), 'test-house-one-edp', 'most popular: most entries');
select is((select (j->>'first_year')::int || '-' || (j->>'last_year')::int from p), '2010-2015', 'release years');
select is((select j->'lines' from p), '[{"name": "One", "slug": "test-house-one-edp", "count": 2}]'::jsonb,
  'a line is an original with its editions');
select is((select jsonb_array_length(j->'concentrations') from p), 3, 'concentration facets');
select is((select j->'accords'->0 from p), '{"code": "woody", "count": 2}'::jsonb, 'accord facets, most common first');
select is(public.brand_profile('no-such-house'), null, 'unknown house: null');

select * from finish();
rollback;
