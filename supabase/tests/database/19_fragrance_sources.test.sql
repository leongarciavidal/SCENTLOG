-- =============================================================================
-- Official fragrance sources: status columns, guard trigger, admin-only RPC
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-1111-1111-1111-111111111111', 'admin@example.com', '{"username":"curator"}'),
  ('bbbbbbbb-2222-2222-2222-222222222222', 'user@example.com',  '{"username":"regular"}');
update public.profiles set is_admin = true where id = 'aaaaaaaa-1111-1111-1111-111111111111';

insert into public.brands (id, slug, name) values
  ('cccccccc-0000-0000-0000-000000000001', 'maison-ete', 'Maison Été');
insert into public.fragrances (id, slug, brand_id, name, concentration, source_url) values
  ('dddddddd-0000-0000-0000-000000000001', 'maison-ete-reverie', 'cccccccc-0000-0000-0000-000000000001', 'Rêverie', 'edp',
   'https://www.maison-ete.example/collections/all'),
  ('dddddddd-0000-0000-0000-000000000002', 'maison-ete-aube', 'cccccccc-0000-0000-0000-000000000001', 'Aube', 'edt', null);

-- Columns and constraints ------------------------------------------------------
select is(
  (select source_domain from public.fragrances where id = 'dddddddd-0000-0000-0000-000000000001'),
  'maison-ete.example', 'source_domain is derived from the URL, without www');

select throws_ok(
  $$ update public.fragrances set source_status = 'verified', source_checked_at = now(), source_url = null
     where id = 'dddddddd-0000-0000-0000-000000000002' $$,
  '23514', null, 'a verified source needs a URL');

select throws_ok(
  $$ update public.fragrances set source_status = 'verified', source_kind = 'third_party', source_checked_at = now()
     where id = 'dddddddd-0000-0000-0000-000000000001' $$,
  '23514', null, 'a third-party page can never be a verified source');

-- Verified product page (as written by the sources migration).
update public.fragrances set
  source_url = 'https://www.maison-ete.example/products/reverie',
  source_status = 'verified', source_kind = 'official_product', verified_on = '2026-12-07',
  source_checked_at = now()
where id = 'dddddddd-0000-0000-0000-000000000001';

-- Guard trigger: a catalogue import (no source_checked_at) cannot replace it.
update public.fragrances set source_url = 'https://www.maison-ete.example/collections/all'
  where id = 'dddddddd-0000-0000-0000-000000000001';
select is(
  (select source_url from public.fragrances where id = 'dddddddd-0000-0000-0000-000000000001'),
  'https://www.maison-ete.example/products/reverie', 'catalogue imports never overwrite a verified source');

-- …while an unverified one is sent back to the research queue.
update public.fragrances set source_status = 'pending', source_kind = 'official_catalog',
  source_url = 'https://www.maison-ete.example/collections/men', source_checked_at = now() - interval '1 day'
  where id = 'dddddddd-0000-0000-0000-000000000002';
update public.fragrances set source_url = 'https://www.maison-ete.example/products/aube'
  where id = 'dddddddd-0000-0000-0000-000000000002';
select is(
  (select source_status from public.fragrances where id = 'dddddddd-0000-0000-0000-000000000002'),
  null, 'a new unchecked link resets the review status');

-- Regular user -------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"bbbbbbbb-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.admin_set_fragrance_source('dddddddd-0000-0000-0000-000000000001', 'set', 'https://evil.example/x') $$,
  '42501', null, 'regular users cannot change sources');
select throws_ok(
  $$ update public.fragrances set source_url = 'https://evil.example/x' where id = 'dddddddd-0000-0000-0000-000000000001' $$,
  '42501', null, 'regular users cannot write the source columns directly');

-- Admin ----------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"aaaaaaaa-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.admin_set_fragrance_source('dddddddd-0000-0000-0000-000000000002', 'set', 'http://insecure.example/x') $$,
  '22023', null, 'only https links are accepted');

select lives_ok(
  $$ select public.admin_set_fragrance_source('dddddddd-0000-0000-0000-000000000002', 'set',
       'https://www.maison-ete.example/products/aube', 'verified', 'official_product', 'checked by hand', 200::smallint) $$,
  'admin sets a verified source');
select results_eq(
  $$ select source_status, source_kind, verified_on = current_date, source_http_status::int, data_source
     from public.fragrances where id = 'dddddddd-0000-0000-0000-000000000002' $$,
  $$ values ('verified'::text, 'official_product'::text, true, 200, 'verified'::text) $$,
  'manual source is verified, dated and typed');

-- A better link waits as a candidate; accepting it replaces the source.
reset role;
update public.fragrances set source_candidate_url = 'https://www.maison-ete.example/en/products/reverie'
  where id = 'dddddddd-0000-0000-0000-000000000001';
set local role authenticated;
select lives_ok(
  $$ select public.admin_set_fragrance_source('dddddddd-0000-0000-0000-000000000001', 'accept_candidate') $$,
  'admin accepts the candidate');
select results_eq(
  $$ select source_url, source_candidate_url from public.fragrances where id = 'dddddddd-0000-0000-0000-000000000001' $$,
  $$ values ('https://www.maison-ete.example/en/products/reverie'::text, null::text) $$,
  'candidate becomes the source');

-- Retry keeps a verified link but queues the others; clearing marks not found.
select lives_ok(
  $$ select public.admin_set_fragrance_source('dddddddd-0000-0000-0000-000000000002', 'set') $$,
  'admin clears a source');
select results_eq(
  $$ select source_status, source_url from public.fragrances where id = 'dddddddd-0000-0000-0000-000000000002' $$,
  $$ values ('not_found'::text, null::text) $$,
  'a cleared source is marked as not found');

select * from finish();
rollback;
