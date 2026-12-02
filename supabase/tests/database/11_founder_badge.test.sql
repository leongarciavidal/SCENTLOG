-- =============================================================================
-- Founder badge cannot be self-assigned
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(3);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1111111-0000-0000-0000-0000000000f1', 'founder-test@example.com', '{"username":"no_founder"}');

select is(
  (select is_founder from public.profiles where username = 'no_founder'),
  false, 'new profiles are not founders');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a1111111-0000-0000-0000-0000000000f1","role":"authenticated"}';

select throws_ok(
  $$ update public.profiles set is_founder = true where username = 'no_founder' $$,
  '42501', null, 'users cannot give themselves the founder badge');
select lives_ok(
  $$ update public.profiles set bio = 'hola' where username = 'no_founder' $$,
  'normal profile edits still work');

select * from finish();
rollback;
