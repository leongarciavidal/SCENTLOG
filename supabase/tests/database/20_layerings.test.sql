-- =============================================================================
-- Layering creator: composition rules, ownership, visibility, likes and saves
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(20);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1111111-0000-0000-0000-0000000000a1', 'lay-1@example.com', '{"username":"layer_owner"}'),
  ('a1111111-0000-0000-0000-0000000000a2', 'lay-2@example.com', '{"username":"layer_fan"}');

insert into public.brands (id, slug, name) values
  ('a2222222-0000-0000-0000-0000000000b1', 'layer-test-house', 'Layer Test House');
insert into public.fragrances (id, slug, brand_id, name, concentration) values
  ('a3333333-0000-0000-0000-0000000000c1', 'layer-test-one-edp', 'a2222222-0000-0000-0000-0000000000b1', 'One', 'edp'),
  ('a3333333-0000-0000-0000-0000000000c2', 'layer-test-two-edp', 'a2222222-0000-0000-0000-0000000000b1', 'Two', 'edp'),
  ('a3333333-0000-0000-0000-0000000000c3', 'layer-test-three-edp', 'a2222222-0000-0000-0000-0000000000b1', 'Three', 'edp');

-- Visitors cannot create anything.
set local role anon;
select throws_ok(
  $$ select public.save_layering(null, 'X', null, null, true,
       array['a3333333-0000-0000-0000-0000000000c1','a3333333-0000-0000-0000-0000000000c2']::uuid[],
       array[50,50]::smallint[]) $$,
  '42501', null, 'visitors cannot save layerings');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a1111111-0000-0000-0000-0000000000a1","role":"authenticated"}';

-- Composition rules.
select throws_ok(
  $$ select public.save_layering(null, 'Solo', null, null, true,
       array['a3333333-0000-0000-0000-0000000000c1']::uuid[], array[100]::smallint[]) $$,
  '22023', null, 'at least two fragrances');
select throws_ok(
  $$ select public.save_layering(null, 'Bad sum', null, null, true,
       array['a3333333-0000-0000-0000-0000000000c1','a3333333-0000-0000-0000-0000000000c2']::uuid[],
       array[60,30]::smallint[]) $$,
  '22023', null, 'percentages must add up to 100');
select throws_ok(
  $$ select public.save_layering(null, 'Twice', null, null, true,
       array['a3333333-0000-0000-0000-0000000000c1','a3333333-0000-0000-0000-0000000000c1']::uuid[],
       array[50,50]::smallint[]) $$,
  '22023', null, 'a fragrance cannot appear twice');
select throws_ok(
  $$ select public.save_layering(null, 'Ghost', null, null, true,
       array['a3333333-0000-0000-0000-0000000000c1','a3333333-0000-0000-0000-0000000000ff']::uuid[],
       array[50,50]::smallint[]) $$,
  '22023', null, 'only catalogue fragrances');
select throws_ok(
  $$ select public.save_layering(null, '   ', null, null, true,
       array['a3333333-0000-0000-0000-0000000000c1','a3333333-0000-0000-0000-0000000000c2']::uuid[],
       array[50,50]::smallint[]) $$,
  '23514', null, 'a title is required');

-- A valid public layering and a private one.
create temporary table ids (name text primary key, id uuid) on commit drop;
grant all on ids to authenticated, anon;
insert into ids values ('public', public.save_layering(null, 'Amber cloud', 'Warm and soft', '2 sprays chest', true,
  array['a3333333-0000-0000-0000-0000000000c1','a3333333-0000-0000-0000-0000000000c2']::uuid[],
  array[70,30]::smallint[]));
insert into ids values ('private', public.save_layering(null, 'Secret', null, null, false,
  array['a3333333-0000-0000-0000-0000000000c2','a3333333-0000-0000-0000-0000000000c3']::uuid[],
  array[50,50]::smallint[]));

select is(
  (select item_count from public.layerings where id = (select id from ids where name = 'public')),
  2, 'item_count is kept by trigger');
select results_eq(
  $$ select position::int, percentage::int from public.layering_items
     where layering_id = (select id from ids where name = 'public') order by position $$,
  $$ values (0, 70), (1, 30) $$,
  'items keep their order and percentages');

-- Replacing the composition.
select lives_ok(
  $$ select public.save_layering((select id from ids where name = 'public'), 'Amber cloud II', null, null, true,
       array['a3333333-0000-0000-0000-0000000000c3','a3333333-0000-0000-0000-0000000000c1','a3333333-0000-0000-0000-0000000000c2']::uuid[],
       array[40,40,20]::smallint[]) $$,
  'owners can replace a layering');
select is(
  (select item_count from public.layerings where id = (select id from ids where name = 'public')),
  3, 'the new composition replaces the old one');

-- Counters cannot be written directly.
select throws_ok(
  $$ update public.layerings set like_count = 999 where id = (select id from ids where name = 'public') $$,
  '42501', null, 'counters are protected');

-- Another member.
set local request.jwt.claims = '{"sub":"a1111111-0000-0000-0000-0000000000a2","role":"authenticated"}';
select throws_ok(
  $$ select public.save_layering((select id from ids where name = 'public'), 'Hijack', null, null, true,
       array['a3333333-0000-0000-0000-0000000000c1','a3333333-0000-0000-0000-0000000000c2']::uuid[],
       array[50,50]::smallint[]) $$,
  '42501', null, 'only the owner can edit');
select is(
  (select count(*)::int from public.layerings where id = (select id from ids where name = 'private')),
  0, 'private layerings are hidden from others');
select is(
  (select count(*)::int from public.layering_items where layering_id = (select id from ids where name = 'private')),
  0, 'and so are their items');

select lives_ok(
  $$ insert into public.layering_likes (user_id, layering_id)
     values ('a1111111-0000-0000-0000-0000000000a2', (select id from ids where name = 'public'));
     insert into public.layering_saves (user_id, layering_id)
     values ('a1111111-0000-0000-0000-0000000000a2', (select id from ids where name = 'public')) $$,
  'members can like and save public layerings');
select throws_ok(
  $$ insert into public.layering_likes (user_id, layering_id)
     values ('a1111111-0000-0000-0000-0000000000a2', (select id from ids where name = 'private')) $$,
  '42501', null, 'private layerings cannot be liked');
select throws_ok(
  $$ insert into public.layering_likes (user_id, layering_id)
     values ('a1111111-0000-0000-0000-0000000000a1', (select id from ids where name = 'public')) $$,
  '42501', null, 'nobody likes on behalf of someone else');
select is(
  (select (like_count, save_count)::text from public.layerings where id = (select id from ids where name = 'public')),
  '(1,1)', 'like and save counters follow');

-- Saves are private bookmarks.
set local request.jwt.claims = '{"sub":"a1111111-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is(
  (select count(*)::int from public.layering_saves where layering_id = (select id from ids where name = 'public')),
  0, 'saves are visible only to whoever saved');

-- Visitors see public layerings.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is(
  (select count(*)::int from public.layerings where id in (select id from ids)),
  1, 'visitors see public layerings only');

select * from finish();
rollback;
