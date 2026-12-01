-- =============================================================================
-- SCENTLOG — Brand fragrance counts without PostgREST aggregates
-- -----------------------------------------------------------------------------
-- Hosted Supabase projects disable aggregate functions in the Data API by
-- default, so `brands?select=fragrances(count)` fails in production. This view
-- computes the counts in SQL instead. security_invoker = true makes it respect
-- the caller's Row Level Security, like a normal table query.
-- =============================================================================

create view public.brand_stats
with (security_invoker = true)
as
select
  b.id,
  b.slug,
  b.name,
  b.country,
  count(f.id)::int as fragrance_count
from public.brands b
left join public.fragrances f on f.brand_id = b.id
group by b.id;

grant select on public.brand_stats to anon, authenticated;
