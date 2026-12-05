-- SCENTLOG: remove ALL demo content. Docs: docs/contenido-demo.md.
--
-- Deletes the demo accounts (profiles.is_demo = true) from auth.users. Every
-- table that belongs to a user cascades from there, so their collections,
-- ratings, reviews, lists, follows, likes, comments and activity go too, and
-- the database triggers recompute every counter and average (fragrance
-- ratings, review and list counts, followers, likes...).
--
-- Real accounts are never touched: the only rows deleted are demo accounts and
-- what hangs from them. If a real user liked or commented on demo content,
-- that like or comment disappears with the demo review or list it pointed to.
--
-- Safe to run more than once.

begin;

-- What will be deleted (shown before deleting).
select
  (select count(*) from public.profiles where is_demo) as demo_accounts,
  (select count(*) from public.reviews r join public.profiles p on p.id = r.user_id where p.is_demo) as demo_reviews,
  (select count(*) from public.user_fragrances uf join public.profiles p on p.id = uf.user_id where p.is_demo) as demo_collection_entries,
  (select count(*) from public.lists l join public.profiles p on p.id = l.user_id where p.is_demo) as demo_lists;

delete from auth.users u
using public.profiles p
where p.id = u.id
  and p.is_demo
  and u.email like '%@demo.scentlog.invalid';

-- Must be zero afterwards.
do $$
begin
  if exists (select 1 from public.profiles where is_demo) then
    raise exception 'Some demo profiles were not removed';
  end if;
end $$;

commit;
