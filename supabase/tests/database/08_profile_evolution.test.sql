-- =============================================================================
-- Profile evolution: location, diary logs, fragrance likes, new activity
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1111111-0000-0000-0000-000000000001', 'uno@example.com', '{"username":"uno_log"}'),
  ('a2222222-0000-0000-0000-000000000002', 'dos@example.com', '{"username":"dos_log"}');

-- A fragrance from the catalogue.
create temp table frag as select id from public.fragrances where slug = 'ysl-y-edp';
grant select on frag to authenticated, anon;

set local role authenticated;
set local request.jwt.claims = '{"sub":"a1111111-0000-0000-0000-000000000001","role":"authenticated"}';

-- Location --------------------------------------------------------------------------
select lives_ok(
  $$ update public.profiles set location = 'Málaga' where id = 'a1111111-0000-0000-0000-000000000001' $$,
  'users can set their own location');
select throws_ok(
  $$ update public.profiles set location = repeat('x', 61) where id = 'a1111111-0000-0000-0000-000000000001' $$,
  '23514', null, 'location is at most 60 characters');

-- Diary logs ----------------------------------------------------------------------------
select lives_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, worn_on, rating, note, occasion, tags, is_private)
     select 'a1111111-0000-0000-0000-000000000001', id, current_date, 4.5, 'Cena con amigos', 'evening',
            array['verano', 'noche-de-cena'], false
     from frag $$,
  'owner logs a wear with rating, note, occasion and tags');
select lives_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, worn_on, is_private)
     select 'a1111111-0000-0000-0000-000000000001', id, current_date - 1, false from frag $$,
  'the same fragrance can be logged on several days (diary ≠ collection)');
select is(
  (select count(*)::int from public.activity_events
   where actor_id = 'a1111111-0000-0000-0000-000000000001' and type = 'diary_log'),
  2, 'each public log creates an activity event');
select throws_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, tags)
     select 'a1111111-0000-0000-0000-000000000001', id, array['Con Espacio'] from frag $$,
  '23514', null, 'invalid tags are rejected');
select throws_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, occasion)
     select 'a1111111-0000-0000-0000-000000000001', id, 'party' from frag $$,
  '23514', null, 'unknown occasions are rejected');
select throws_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, worn_on)
     select 'a1111111-0000-0000-0000-000000000001', id, current_date + 10 from frag $$,
  '23514', null, 'future dates are rejected');
select throws_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id)
     select 'a2222222-0000-0000-0000-000000000002', id from frag $$,
  '42501', null, 'nobody can log in another user''s diary');

-- Private logs: activity removed and hidden from others.
update public.diary_logs set is_private = true
where user_id = 'a1111111-0000-0000-0000-000000000001' and worn_on = current_date - 1;
select is(
  (select count(*)::int from public.activity_events
   where actor_id = 'a1111111-0000-0000-0000-000000000001' and type = 'diary_log'),
  1, 'making a log private removes its activity event');

-- Fragrance likes --------------------------------------------------------------------------
select lives_ok(
  $$ insert into public.fragrance_likes (user_id, fragrance_id)
     select 'a1111111-0000-0000-0000-000000000001', id from frag $$,
  'users like a fragrance');
select is(
  (select count(*)::int from public.activity_events
   where actor_id = 'a1111111-0000-0000-0000-000000000001' and type = 'fragrance_like'),
  1, 'liking creates an activity event');
delete from public.fragrance_likes where user_id = 'a1111111-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.activity_events
   where actor_id = 'a1111111-0000-0000-0000-000000000001' and type = 'fragrance_like'),
  0, 'unliking removes the activity event');
select throws_ok(
  $$ insert into public.fragrance_likes (user_id, fragrance_id)
     select 'a2222222-0000-0000-0000-000000000002', id from frag $$,
  '42501', null, 'nobody can like on behalf of someone else');

-- Favourites: re-saving the same four does not repeat the event ---------------------------
select lives_ok(
  $$ select public.set_profile_favorites(array[(select id from frag)]) $$, 'set a favourite');
select lives_ok(
  $$ select public.set_profile_favorites(array[(select id from frag)]) $$, 'save the same favourite again');
select is(
  (select count(*)::int from public.activity_events
   where actor_id = 'a1111111-0000-0000-0000-000000000001' and type = 'favorite'),
  1, 'a favourite is announced only once');

-- Another user cannot see the private log ---------------------------------------------------
set local request.jwt.claims = '{"sub":"a2222222-0000-0000-0000-000000000002","role":"authenticated"}';
select is(
  (select count(*)::int from public.diary_logs where user_id = 'a1111111-0000-0000-0000-000000000001'),
  1, 'other users only see public diary logs');

select * from finish();
rollback;
