-- =============================================================================
-- Wear journal: details on diary logs, private by default, journal stats
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-aaaa-aaaa-aaaa-111111111111', 'una@example.com', '{"username":"una"}'),
  ('22222222-bbbb-bbbb-bbbb-222222222222', 'dos@example.com', '{"username":"dos"}');

insert into public.brands (id, slug, name) values ('99999999-0000-0000-0000-000000000001', 'house', 'House');
insert into public.fragrances (id, slug, brand_id, name, concentration) values
  ('f0000000-0000-0000-0000-000000000001', 'house-a', '99999999-0000-0000-0000-000000000001', 'A', 'edp'),
  ('f0000000-0000-0000-0000-000000000002', 'house-b', '99999999-0000-0000-0000-000000000001', 'B', 'edp');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-aaaa-aaaa-aaaa-111111111111","role":"authenticated"}';

select lives_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, worn_on, worn_at, weather, temperature_c, feelings)
     values ('11111111-aaaa-aaaa-aaaa-111111111111', 'f0000000-0000-0000-0000-000000000001',
             current_date, '19:30', 'rainy', 9, array['cozy','confident']) $$,
  'a wear can carry time, weather, temperature and feelings');

select is(
  (select is_private from public.diary_logs where user_id = '11111111-aaaa-aaaa-aaaa-111111111111'),
  true, 'wears are private by default');

select throws_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, worn_on, temperature_c)
     values ('11111111-aaaa-aaaa-aaaa-111111111111', 'f0000000-0000-0000-0000-000000000001', current_date, 80) $$,
  '23514', null, 'temperatures out of range are refused');
select throws_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, worn_on, weather)
     values ('11111111-aaaa-aaaa-aaaa-111111111111', 'f0000000-0000-0000-0000-000000000001', current_date, 'tornado') $$,
  '23514', null, 'unknown weather is refused');
select throws_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, worn_on, feelings)
     values ('11111111-aaaa-aaaa-aaaa-111111111111', 'f0000000-0000-0000-0000-000000000001', current_date, array['grumpy']) $$,
  '23514', null, 'unknown feelings are refused');
select throws_ok(
  $$ insert into public.diary_logs (user_id, fragrance_id, worn_on, feelings)
     values ('11111111-aaaa-aaaa-aaaa-111111111111', 'f0000000-0000-0000-0000-000000000001', current_date,
             array['cozy','fresh','happy','calm','elegant','sensual','focused']) $$,
  '23514', null, 'more than six feelings are refused');

-- One public wear of another fragrance.
insert into public.diary_logs (user_id, fragrance_id, worn_on, is_private)
values ('11111111-aaaa-aaaa-aaaa-111111111111', 'f0000000-0000-0000-0000-000000000002', current_date - 1, false);

select is(
  (public.wear_journal_stats('11111111-aaaa-aaaa-aaaa-111111111111', current_date) ->> 'total')::int,
  2, 'the owner''s stats count private and public wears');
select is(
  (public.wear_journal_stats('11111111-aaaa-aaaa-aaaa-111111111111', current_date) -> 'feelings' -> 0 ->> 'uses')::int,
  1, 'feelings are counted');
select is(
  (select count(*)::int from public.activity_events
    where actor_id = '11111111-aaaa-aaaa-aaaa-111111111111' and diary_log_id is not null),
  1, 'only the shared wear becomes activity');

-- Another user only sees the public wear.
set local request.jwt.claims = '{"sub":"22222222-bbbb-bbbb-bbbb-222222222222","role":"authenticated"}';
select is(
  (public.wear_journal_stats('11111111-aaaa-aaaa-aaaa-111111111111', current_date) ->> 'total')::int,
  1, 'other users'' stats only count shared wears');
select is(
  (public.wear_journal_stats('11111111-aaaa-aaaa-aaaa-111111111111', current_date) -> 'weather'),
  '[]'::jsonb, 'details of private wears do not leak through stats');

select * from finish();
rollback;
