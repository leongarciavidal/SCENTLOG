-- =============================================================================
-- Brand logos: columns, constraints, admin-only RPC
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-1111-1111-1111-111111111111', 'admin@example.com', '{"username":"curator"}'),
  ('bbbbbbbb-2222-2222-2222-222222222222', 'user@example.com',  '{"username":"regular"}');
update public.profiles set is_admin = true where id = 'aaaaaaaa-1111-1111-1111-111111111111';

insert into public.brands (id, slug, name, website_url) values
  ('cccccccc-0000-0000-0000-000000000001', 'maison-ete', 'Maison Été', 'https://www.maison-ete.example');

-- Defaults and constraints -----------------------------------------------------
select is(
  (select logo_source from public.brands where id = 'cccccccc-0000-0000-0000-000000000001'),
  'brandfetch', 'a new brand gets its logo from the provider by default');

select throws_ok(
  $$ update public.brands set logo_source = 'clearbit' where slug = 'maison-ete' $$,
  '23514', null, 'only known logo sources are allowed');

select throws_ok(
  $$ update public.brands set logo_source = 'official', logo_url = null where slug = 'maison-ete' $$,
  '23514', null, 'an official logo needs a URL');

select throws_ok(
  $$ update public.brands set logo_url = 'http://insecure.example/logo.svg' where slug = 'maison-ete' $$,
  '23514', null, 'logo URLs must be https');

select throws_ok(
  $$ update public.brands set logo_domain = 'https://maison-ete.example/' where slug = 'maison-ete' $$,
  '23514', null, 'logo_domain is a bare domain');

-- Regular user -------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-2222-2222-2222-222222222222","role":"authenticated"}', true);

select throws_ok(
  $$ select public.admin_set_brand_logo('cccccccc-0000-0000-0000-000000000001', 'none') $$,
  '42501', null, 'a regular user cannot change a logo');

select throws_ok(
  $$ update public.brands set logo_source = 'none' where slug = 'maison-ete' $$,
  '42501', null, 'brands cannot be updated directly');

-- Admin --------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-1111-1111-1111-111111111111","role":"authenticated"}', true);

select lives_ok(
  $$ select public.admin_set_brand_logo('cccccccc-0000-0000-0000-000000000001', 'official', '',
       'https://cdn.maison-ete.example/logo.svg', 'https://cdn.maison-ete.example/logo-white.svg') $$,
  'an admin sets an official logo');

reset role;
select results_eq(
  $$ select logo_source, logo_domain, logo_url, logo_dark_url, logo_updated_at is not null
     from public.brands where slug = 'maison-ete' $$,
  $$ values ('official'::text, null::text, 'https://cdn.maison-ete.example/logo.svg'::text,
             'https://cdn.maison-ete.example/logo-white.svg'::text, true) $$,
  'the logo is saved, empty domain stored as null, with its update time');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-1111-1111-1111-111111111111","role":"authenticated"}', true);
select lives_ok(
  $$ select public.admin_set_brand_logo('cccccccc-0000-0000-0000-000000000001', 'brandfetch', ' Maison-Ete.Example ') $$,
  'an admin can go back to the provider with a domain override');
reset role;
select is(
  (select logo_domain from public.brands where slug = 'maison-ete'),
  'maison-ete.example', 'the domain override is trimmed and lower-cased');

select * from finish();
rollback;
