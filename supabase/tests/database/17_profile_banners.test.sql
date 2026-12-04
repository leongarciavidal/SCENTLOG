-- =============================================================================
-- Profile banners: each user manages only their own banner and its files
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

insert into auth.users (id, email, raw_user_meta_data) values
  ('f5555555-0000-0000-0000-00000000b0a1', 'banner-1@example.com', '{"username":"banner_owner"}'),
  ('f5555555-0000-0000-0000-00000000b0a2', 'banner-2@example.com', '{"username":"banner_other"}');

select is(
  (select banner_path is null and banner_position_x = 50 and banner_position_y = 50
   from public.profiles where id = 'f5555555-0000-0000-0000-00000000b0a1'),
  true, 'profiles start without a banner, centred');

set local role authenticated;
set local request.jwt.claims = '{"sub":"f5555555-0000-0000-0000-00000000b0a1","role":"authenticated"}';

select lives_ok(
  $$ update public.profiles
     set banner_path = 'f5555555-0000-0000-0000-00000000b0a1/1765000000000.webp',
         banner_position_x = 30, banner_position_y = 70
     where id = 'f5555555-0000-0000-0000-00000000b0a1' $$,
  'owners can set their banner and its framing');
select throws_ok(
  $$ update public.profiles
     set banner_path = 'f5555555-0000-0000-0000-00000000b0a2/1765000000000.webp'
     where id = 'f5555555-0000-0000-0000-00000000b0a1' $$,
  '23514', null, 'a banner must be a file in the owner''s own folder');
select throws_ok(
  $$ update public.profiles set banner_path = 'https://evil.example.com/x.jpg'
     where id = 'f5555555-0000-0000-0000-00000000b0a1' $$,
  '23514', null, 'outside URLs are rejected');
select throws_ok(
  $$ update public.profiles set banner_path = 'f5555555-0000-0000-0000-00000000b0a1/../x.webp'
     where id = 'f5555555-0000-0000-0000-00000000b0a1' $$,
  '23514', null, 'only plain file names');
select throws_ok(
  $$ update public.profiles set banner_position_y = 101
     where id = 'f5555555-0000-0000-0000-00000000b0a1' $$,
  '23514', null, 'framing stays between 0 and 100');

-- Storage: own folder only.
select lives_ok(
  $$ insert into storage.objects (bucket_id, name, owner)
     values ('profile-banners', 'f5555555-0000-0000-0000-00000000b0a1/1765000000000.webp',
             'f5555555-0000-0000-0000-00000000b0a1') $$,
  'owners upload banners into their own folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner)
     values ('profile-banners', 'f5555555-0000-0000-0000-00000000b0a2/1.webp',
             'f5555555-0000-0000-0000-00000000b0a1') $$,
  '42501', null, 'nobody uploads into someone else''s folder');

-- Another user cannot change or delete it.
set local request.jwt.claims = '{"sub":"f5555555-0000-0000-0000-00000000b0a2","role":"authenticated"}';
update public.profiles set banner_path = null where id = 'f5555555-0000-0000-0000-00000000b0a1';
select is(
  (select banner_path from public.profiles where id = 'f5555555-0000-0000-0000-00000000b0a1'),
  'f5555555-0000-0000-0000-00000000b0a1/1765000000000.webp',
  'another user cannot remove someone''s banner');
select is(
  (select count(*)::int from storage.objects
   where bucket_id = 'profile-banners' and name like 'f5555555-0000-0000-0000-00000000b0a1/%'),
  0, 'other users cannot even list someone''s banner files');

reset role;
-- Storage forbids direct SQL deletes, so check the delete policy itself.
select ok(
  exists (
    select from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and cmd = 'DELETE'
      and policyname = 'Users delete banners in their own folder'
      and qual like '%profile-banners%' and qual like '%auth.uid()%'
  ),
  'banner files can only be deleted from the owner''s own folder');

-- Visitors can read banners (public profile data).
set local role anon;
select is(
  (select banner_position_x from public.profiles where id = 'f5555555-0000-0000-0000-00000000b0a1'),
  30::smallint, 'visitors can read the banner and its framing');

select * from finish();
rollback;
