-- Performance: the catalogue's default order ("popular": most logged, then
-- best rated, then id as a stable tie-breaker) and the homepage/Discover
-- favourites can now read the first rows straight from an index instead of
-- sorting the whole catalogue on every request (3.2 ms -> 0.05 ms locally with
-- 3,751 fragrances; the gap grows with the catalogue).
-- Additive and idempotent: no data is changed.

create index if not exists fragrances_popular_sort_idx
  on public.fragrances (diary_count desc, rating_avg desc nulls last, id);
