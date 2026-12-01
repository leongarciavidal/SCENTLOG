-- =============================================================================
-- Rating activity events
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a9999999-0000-0000-0000-000000000009', 'nueve@example.com', '{"username":"nueve_rate"}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"a9999999-0000-0000-0000-000000000009","role":"authenticated"}';

insert into public.user_fragrances (user_id, fragrance_id, status, rating)
select 'a9999999-0000-0000-0000-000000000009', id, 'owned', 3 from public.fragrances where slug = 'ysl-y-edp';

create temp view rating_events as
  select count(*)::int as n from public.activity_events
  where actor_id = 'a9999999-0000-0000-0000-000000000009' and type = 'rating';

select is((select n from rating_events), 0, 'a rating given on creation does not add a rating event');

update public.user_fragrances set rating = 4.5 where user_id = 'a9999999-0000-0000-0000-000000000009';
select is((select n from rating_events), 1, 're-rating creates a rating event');

update public.user_fragrances set rating = 5 where user_id = 'a9999999-0000-0000-0000-000000000009';
select is((select n from rating_events), 1, 'only the latest rating is kept as an event');

update public.user_fragrances set notes = 'otra nota' where user_id = 'a9999999-0000-0000-0000-000000000009';
select is((select n from rating_events), 1, 'edits that do not change the rating add nothing');

update public.user_fragrances set rating = null where user_id = 'a9999999-0000-0000-0000-000000000009';
select is((select n from rating_events), 0, 'clearing the rating removes the event');

update public.user_fragrances set is_private = true, rating = 4 where user_id = 'a9999999-0000-0000-0000-000000000009';
select is((select n from rating_events), 0, 'private entries never create rating events');

select * from finish();
rollback;
