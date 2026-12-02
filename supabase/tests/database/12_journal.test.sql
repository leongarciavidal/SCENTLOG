-- =============================================================================
-- SCENTLOG JOURNAL: editorial workflow and visibility
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1111111-0000-0000-0000-00000000aa01', 'journal-admin@example.com', '{"username":"journal_admin"}'),
  ('a1111111-0000-0000-0000-00000000aa02', 'journal-user@example.com',  '{"username":"journal_user"}');
update public.profiles set is_admin = true where id = 'a1111111-0000-0000-0000-00000000aa01';

insert into public.news_articles
  (id, slug, status, category, title_en, title_es, excerpt_en, excerpt_es, body_en, body_es,
   source_name, source_url)
values
  ('b2222222-0000-0000-0000-0000000000a1', 'draft-story', 'pending', 'industry',
   'Draft', 'Borrador', null, null, null, null, 'Source', 'https://example.com/a'),
  ('b2222222-0000-0000-0000-0000000000a2', 'live-story', 'published', 'trends',
   'Live', 'Publicada', 'Excerpt', 'Resumen', 'Body', 'Cuerpo', 'Source', 'https://example.com/b');

select isnt((select published_at from public.news_articles where slug = 'live-story'), null,
  'publishing sets the publication date');

select throws_ok(
  $$ insert into public.news_articles (slug, status, category, title_en)
     values ('half-done', 'published', 'events', 'Only a title') $$,
  '23514', null, 'an incomplete article cannot be published');

select throws_ok(
  $$ insert into public.news_articles (slug, status, category, title_en, title_es, excerpt_en,
       excerpt_es, body_en, body_es)
     values ('no-credit', 'published', 'events', 'a', 'b', 'c', 'd', 'e', 'f') $$,
  '23514', null, 'a real article cannot be published without crediting its source');

select throws_ok(
  $$ insert into public.news_sources (name, homepage_url, feed_url, is_active)
     values ('Unchecked', 'https://example.org', 'https://example.org/feed', true) $$,
  '23514', null, 'a source cannot be activated before its terms are checked');

-- ---------------------------------------------------------------- visitors
set local role anon;
select is((select count(*) from public.news_articles where slug in ('draft-story', 'live-story'))::int, 1,
  'visitors only see published articles');
select is((select slug from public.news_articles where slug in ('draft-story', 'live-story')), 'live-story', 'the published one');
select throws_ok($$ select * from public.news_sources $$, '42501', null,
  'visitors cannot read sources');
select throws_ok($$ select * from public.news_fetch_logs $$, '42501', null,
  'visitors cannot read fetch logs');

-- ---------------------------------------------------------- regular users
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"a1111111-0000-0000-0000-00000000aa02","role":"authenticated"}';
select is((select count(*) from public.news_articles where slug in ('draft-story', 'live-story'))::int, 1,
  'regular users only see published articles');
select is((select count(*) from public.news_sources)::int, 0, 'regular users see no sources');
select throws_ok(
  $$ insert into public.news_articles (slug, category, title_en) values ('sneaky', 'trends', 'x') $$,
  '42501', null, 'regular users cannot add articles');
update public.news_articles set status = 'published' where slug = 'draft-story';
reset role;
select is((select status::text from public.news_articles where slug = 'draft-story'), 'pending',
  'regular users cannot publish');

-- ------------------------------------------------------------------ admins
set local role authenticated;
set local request.jwt.claims = '{"sub":"a1111111-0000-0000-0000-00000000aa01","role":"authenticated"}';
select is((select count(*) from public.news_articles where slug in ('draft-story', 'live-story'))::int, 2, 'admins see drafts too');
select lives_ok(
  $$ update public.news_articles set status = 'approved' where slug = 'draft-story' $$,
  'admins move articles through the workflow');
select is((select reviewed_by from public.news_articles where slug = 'draft-story'),
  'a1111111-0000-0000-0000-00000000aa01'::uuid, 'the reviewer is recorded');
select throws_ok(
  $$ update public.news_articles set is_demo = true where slug = 'draft-story' $$,
  '42501', null, 'the demo flag cannot be set from the app');
select lives_ok(
  $$ insert into public.news_sources (name, homepage_url) values ('Test source', 'https://example.net') $$,
  'admins add sources');

select * from finish();
rollback;
