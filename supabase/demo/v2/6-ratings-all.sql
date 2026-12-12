-- SCENTLOG demo content v2, step 6: demo ratings for the fragrances still
-- without any (the low-confidence ones that step 5 skipped), at least 2 each.
-- Needs migration 20261230100000. Idempotent: running it again adds nothing.
-- Demo only: writes rows for demo accounts and never touches real ratings.
--
--   npx supabase db query --remote -f supabase/demo/v2/6-ratings-all.sql
do $seed$
declare
  added integer;
begin
  if not exists (
    select 1 from pg_proc
    where proname = 'demo_fill_ratings' and pronargs = 3
      and pronamespace = 'public'::regnamespace
  ) then
    raise exception 'Run "npx supabase db push --remote" first (migration 20261230100000).';
  end if;
  added := public.demo_fill_ratings(null, 2, true);
  raise notice 'demo ratings added: %', added;
end
$seed$;

select count(*) filter (where rating_count = 0 and demo_rating_count = 0) as fragrances_without_rating,
       count(*) as fragrances
from public.fragrances;
