-- =============================================================================
-- Review translations: only the server writes; visitors read finished ones
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d1111111-0000-0000-0000-00000000d0a1', 'tr-1@example.com', '{"username":"translator_one"}');
insert into public.user_fragrances (user_id, fragrance_id, status)
select 'd1111111-0000-0000-0000-00000000d0a1', id, 'tested'
from public.fragrances where slug = 'le-labo-santal-33-edp';
insert into public.reviews (id, user_id, fragrance_id, body)
select 'e2222222-0000-0000-0000-00000000e0a1', 'd1111111-0000-0000-0000-00000000d0a1', id,
       'Me encanta este perfume.'
from public.fragrances where slug = 'le-labo-santal-33-edp';

-- The server (service role / owner) stores a finished and a pending one.
insert into public.review_translations (review_id, target_language, status, translated_body, source_language)
values ('e2222222-0000-0000-0000-00000000e0a1', 'en', 'done', 'I love this fragrance.', 'es'),
       ('e2222222-0000-0000-0000-00000000e0a1', 'fr', 'pending', null, null);
select throws_ok(
  $$ insert into public.review_translations (review_id, target_language, status)
     values ('e2222222-0000-0000-0000-00000000e0a1', 'en', 'pending') $$,
  '23505', null, 'one translation per review and language');

set local role anon;
select is((select count(*)::int from public.review_translations
           where review_id = 'e2222222-0000-0000-0000-00000000e0a1'), 1, 'visitors only see finished translations');
select is((select translated_body from public.review_translations
           where review_id = 'e2222222-0000-0000-0000-00000000e0a1'), 'I love this fragrance.', 'the stored text');
select throws_ok(
  $$ insert into public.review_translations (review_id, target_language, status, translated_body)
     values ('e2222222-0000-0000-0000-00000000e0a1', 'de', 'done', 'fake') $$,
  '42501', null, 'visitors cannot write translations');

reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"d1111111-0000-0000-0000-00000000d0a1","role":"authenticated"}';
select throws_ok(
  $$ update public.review_translations set translated_body = 'hacked'
     where review_id = 'e2222222-0000-0000-0000-00000000e0a1' $$,
  '42501', null, 'not even the author can edit a translation');
select throws_ok(
  $$ update public.reviews set language = 'en' where id = 'e2222222-0000-0000-0000-00000000e0a1' $$,
  '42501', null, 'users cannot set the detected language');

-- Editing the text resets the translations (the original itself is the edit).
update public.reviews set body = 'Ahora me gusta todavía más.'
where id = 'e2222222-0000-0000-0000-00000000e0a1';
reset role;
select is((select count(*)::int from public.review_translations
           where review_id = 'e2222222-0000-0000-0000-00000000e0a1'), 0,
  'a new text deletes the old translations');
select is((select body from public.reviews where id = 'e2222222-0000-0000-0000-00000000e0a1'),
  'Ahora me gusta todavía más.', 'the original is the author''s text');

select * from finish();
rollback;
