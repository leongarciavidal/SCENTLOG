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
-- A single statement (works from the SQL Editor, psql or `supabase db query`),
-- all-or-nothing, and safe to run more than once.

do $remove$
declare
  removed int;
begin
  delete from auth.users u
  using public.profiles p
  where p.id = u.id
    and p.is_demo
    and u.email like '%@demo.scentlog.invalid';
  get diagnostics removed = row_count;

  if exists (select 1 from public.profiles where is_demo) then
    raise exception 'Some demo profiles were not removed';
  end if;

  raise notice 'Removed % demo accounts and all their content.', removed;
end
$remove$;
