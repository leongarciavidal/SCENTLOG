-- =============================================================================
-- Review insights for a fragrance page, in one call: performance averages from
-- reviews (longevity, projection…), season/time votes, how much ratings agree
-- (spread) and the monthly trend of the community rating.
--
-- Authentic accounts only (no demo/test) and public diary entries only. Each
-- figure carries its own sample size so the page can stay quiet when there are
-- too few data points to mean anything.
-- =============================================================================

create or replace function public.fragrance_review_insights(p_fragrance_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with r as (
    select rv.* from public.reviews rv
    join public.profiles p on p.id = rv.user_id and not p.is_demo and not p.is_test
    where rv.fragrance_id = p_fragrance_id
  ),
  ratings as (
    select uf.rating, uf.rated_at
    from public.user_fragrances uf
    join public.profiles p on p.id = uf.user_id and not p.is_demo and not p.is_test
    where uf.fragrance_id = p_fragrance_id and uf.rating is not null and not uf.is_private
  ),
  months as (
    select date_trunc('month', rated_at) as month, round(avg(rating), 2) as avg, count(*) as n
    from ratings where rated_at is not null
    group by 1
    order by 1
  )
  select jsonb_build_object(
    'dimensions', jsonb_build_object(
      'longevity',   jsonb_build_object('avg', (select round(avg(longevity), 2) from r),   'n', (select count(longevity) from r)),
      'projection',  jsonb_build_object('avg', (select round(avg(projection), 2) from r),  'n', (select count(projection) from r)),
      'sillage',     jsonb_build_object('avg', (select round(avg(sillage), 2) from r),     'n', (select count(sillage) from r)),
      'versatility', jsonb_build_object('avg', (select round(avg(versatility), 2) from r), 'n', (select count(versatility) from r)),
      'value',       jsonb_build_object('avg', (select round(avg(value), 2) from r),       'n', (select count(value) from r))
    ),
    'wear', (
      select jsonb_build_object(
        'voters', count(*) filter (where cardinality(seasons) > 0 or cardinality(times) > 0),
        'spring', count(*) filter (where 'spring' = any (seasons)),
        'summer', count(*) filter (where 'summer' = any (seasons)),
        'autumn', count(*) filter (where 'autumn' = any (seasons)),
        'winter', count(*) filter (where 'winter' = any (seasons)),
        'day',    count(*) filter (where 'day' = any (times)),
        'night',  count(*) filter (where 'night' = any (times)))
      from r
    ),
    'spread', (
      select jsonb_build_object('n', count(*), 'sd', round(coalesce(stddev_samp(rating), 0), 2))
      from ratings
    ),
    'trend', coalesce((
      select jsonb_agg(jsonb_build_object('month', to_char(month, 'YYYY-MM'), 'avg', avg, 'n', n)
                       order by month)
      from months), '[]')
  );
$$;

revoke execute on function public.fragrance_review_insights(uuid) from public;
grant execute on function public.fragrance_review_insights(uuid) to anon, authenticated, service_role;
