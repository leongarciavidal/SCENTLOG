-- =============================================================================
-- Lists for creators: optional video link, validated and private with the list
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
  ('f1111111-0000-0000-0000-00000000f0a1', 'vid-1@example.com', '{"username":"video_owner"}'),
  ('f1111111-0000-0000-0000-00000000f0a2', 'vid-2@example.com', '{"username":"video_other"}');

insert into public.lists (id, user_id, title, is_public) values
  ('f2222222-0000-0000-0000-00000000f0b1', 'f1111111-0000-0000-0000-00000000f0a1', 'Winter', true),
  ('f2222222-0000-0000-0000-00000000f0b2', 'f1111111-0000-0000-0000-00000000f0a1', 'Secret', false);

set local role authenticated;
set local request.jwt.claims = '{"sub":"f1111111-0000-0000-0000-00000000f0a1","role":"authenticated"}';

select lives_ok(
  $$ insert into public.lists (user_id, title, video_url, video_title, video_platform)
     values ('f1111111-0000-0000-0000-00000000f0a1', 'New', 'https://www.instagram.com/p/x',
             'A post', 'instagram') $$,
  'owners can create a list with a video link');
select lives_ok(
  $$ update public.lists
     set video_url = 'https://www.youtube.com/watch?v=abc', video_title = 'My winter picks',
         video_platform = 'youtube'
     where id = 'f2222222-0000-0000-0000-00000000f0b1';
     update public.lists set video_url = 'https://www.tiktok.com/@me/video/1'
     where id = 'f2222222-0000-0000-0000-00000000f0b2' $$,
  'owners can add one later, also to private lists');
select throws_ok(
  $$ update public.lists set video_url = 'javascript:alert(1)'
     where id = 'f2222222-0000-0000-0000-00000000f0b1' $$,
  '23514', null, 'only http(s) links');
select throws_ok(
  $$ update public.lists set video_platform = 'myspace'
     where id = 'f2222222-0000-0000-0000-00000000f0b1' $$,
  '23514', null, 'only known platforms');
select throws_ok(
  $$ update public.lists set video_url = null
     where id = 'f2222222-0000-0000-0000-00000000f0b1' $$,
  '23514', null, 'a title or platform needs a link');
select lives_ok(
  $$ update public.lists set video_url = null, video_title = null, video_platform = null
     where id = 'f2222222-0000-0000-0000-00000000f0b1' $$,
  'the link can be removed');
update public.lists set video_url = 'https://youtu.be/abc'
where id = 'f2222222-0000-0000-0000-00000000f0b1';

-- Someone else cannot change it (RLS: the update matches no rows).
set local request.jwt.claims = '{"sub":"f1111111-0000-0000-0000-00000000f0a2","role":"authenticated"}';
update public.lists set video_url = 'https://evil.example.com/x'
where id = 'f2222222-0000-0000-0000-00000000f0b1';
select is(
  (select video_url from public.lists where id = 'f2222222-0000-0000-0000-00000000f0b1'),
  'https://youtu.be/abc', 'only the owner can edit the link');

-- Visitors see the link of public lists only.
reset role;
set local role anon;
select is(
  (select video_url from public.lists where id = 'f2222222-0000-0000-0000-00000000f0b1'),
  'https://youtu.be/abc', 'visitors see the link of a public list');
select is(
  (select count(*)::int from public.lists where id = 'f2222222-0000-0000-0000-00000000f0b2'),
  0, 'a private list (and its link) stays hidden');

select * from finish();
rollback;
