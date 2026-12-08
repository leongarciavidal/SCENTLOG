-- =============================================================================
-- Review photos: ownership, own-folder paths, limits, visibility, cascade
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
  ('c1111111-0000-0000-0000-0000000000a1', 'photo-1@example.com', '{"username":"photo_author"}'),
  ('c1111111-0000-0000-0000-0000000000a2', 'photo-2@example.com', '{"username":"photo_other"}');
insert into public.brands (id, slug, name) values
  ('c2222222-0000-0000-0000-0000000000b1', 'photo-test-house', 'Photo Test House');
insert into public.fragrances (id, slug, brand_id, name, concentration) values
  ('c3333333-0000-0000-0000-0000000000c1', 'photo-test-one-edp', 'c2222222-0000-0000-0000-0000000000b1', 'One', 'edp');
insert into public.user_fragrances (user_id, fragrance_id, status) values
  ('c1111111-0000-0000-0000-0000000000a1', 'c3333333-0000-0000-0000-0000000000c1', 'tested');
insert into public.reviews (id, user_id, fragrance_id, body) values
  ('c4444444-0000-0000-0000-0000000000d1', 'c1111111-0000-0000-0000-0000000000a1', 'c3333333-0000-0000-0000-0000000000c1', 'Lovely.');

create function pg_temp.photo(n int, owner text default 'c1111111-0000-0000-0000-0000000000a1')
returns text language sql as $$
  select format(
    $i$insert into public.review_photos (review_id, user_id, fragrance_id, path, thumb_path, width, height)
       values ('c4444444-0000-0000-0000-0000000000d1', %L, 'c3333333-0000-0000-0000-0000000000c1',
               %L, %L, 1200, 1600)$i$,
    owner,
    owner || '/c4444444-0000-0000-0000-0000000000d1/' || lpad(n::text, 8, '0') || '-0000-0000-0000-000000000000.webp',
    owner || '/c4444444-0000-0000-0000-0000000000d1/' || lpad(n::text, 8, '0') || '-0000-0000-0000-000000000000-t.webp')
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"c1111111-0000-0000-0000-0000000000a1","role":"authenticated"}';

select lives_ok(pg_temp.photo(1), 'the author adds a photo to their review');

select throws_ok(
  $$ insert into public.review_photos (review_id, user_id, fragrance_id, path, thumb_path, width, height)
     values ('c4444444-0000-0000-0000-0000000000d1', 'c1111111-0000-0000-0000-0000000000a1',
       'c3333333-0000-0000-0000-0000000000c1', 'someone-else/x.webp', 'someone-else/x-t.webp', 10, 10) $$,
  '23514', null, 'paths must be inside <user>/<review>/');

select lives_ok(pg_temp.photo(2), 'second photo');
select lives_ok(pg_temp.photo(3), 'third photo');
select lives_ok(pg_temp.photo(4), 'fourth photo');
select lives_ok(pg_temp.photo(5), 'fifth photo');
select lives_ok(pg_temp.photo(6), 'sixth photo');
select throws_ok(pg_temp.photo(7), '23514', 'a review holds at most 6 photos', 'no seventh photo');

-- Another user can neither attach photos to this review nor delete them.
set local request.jwt.claims = '{"sub":"c1111111-0000-0000-0000-0000000000a2","role":"authenticated"}';
select throws_ok(pg_temp.photo(8, 'c1111111-0000-0000-0000-0000000000a2'), '42501', null,
  'cannot attach photos to someone else''s review');
delete from public.review_photos where review_id = 'c4444444-0000-0000-0000-0000000000d1';

-- Visitors see them (reviews are public); the delete above changed nothing.
set local role anon;
select is(
  (select count(*)::int from public.review_photos where review_id = 'c4444444-0000-0000-0000-0000000000d1'),
  6, 'visitors see the photos; other users could not delete them');

select * from finish();
rollback;
