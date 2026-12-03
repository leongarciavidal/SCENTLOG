-- =============================================================================
-- Brand profiles: one-call statistics for a brand page + verified websites
-- =============================================================================
-- No new tables. brand_profile(p_slug) returns, as one JSON object, figures
-- computed from data SCENTLOG already keeps:
--   * catalogue facts (counts per family, concentration, gender; years; lines),
--     from public.fragrances, which is public;
--   * community figures from the per-fragrance counters (reviews, ratings,
--     entries) that the existing triggers maintain;
--   * collection figures: owned entries that are not private, and how many
--     different people own something by the house.
-- Only totals leave the function (never who owns what), so it can run as
-- security definer and be callable by visitors. It reads one brand's rows via
-- the existing indexes (fragrances.brand_id, user_fragrances.fragrance_id).

create or replace function public.brand_profile(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with b as (
    select id from public.brands where slug = p_slug
  ),
  f as (
    select fr.id, fr.slug, fr.name, fr.parent_id, fr.release_year, fr.concentration,
           fr.gender, fr.family_id, fr.diary_count, fr.review_count, fr.rating_count,
           fr.rating_sum, fr.accords
    from public.fragrances fr
    join b on fr.brand_id = b.id
  ),
  owned as (
    select count(*)::int as entries, count(distinct uf.user_id)::int as people
    from public.user_fragrances uf
    join f on f.id = uf.fragrance_id
    where uf.status = 'owned' and not uf.is_private
  ),
  lines as (
    -- A "line": a fragrance with at least one edition or flanker of the house.
    select root.slug, root.name, (1 + count(*))::int as size
    from f child
    join f root on root.id = child.parent_id
    group by root.slug, root.name
  )
  select case when not exists (select 1 from b) then null else jsonb_build_object(
    'fragrance_count', (select count(*)::int from f),
    'collection_entries', (select entries from owned),
    'collectors', (select people from owned),
    'review_count', (select coalesce(sum(review_count), 0)::int from f),
    'rating_count', (select coalesce(sum(rating_count), 0)::int from f),
    'rating_avg', (select case when sum(rating_count) > 0
                               then round(sum(rating_sum) / sum(rating_count), 2) end from f),
    'most_popular', (select slug from f where diary_count > 0
                     order by diary_count desc, rating_count desc, name limit 1),
    'first_year', (select min(release_year) from f),
    'last_year', (select max(release_year) from f),
    'families', coalesce((
      select jsonb_agg(jsonb_build_object('slug', ff.slug, 'count', x.n) order by x.n desc, ff.slug)
      from (select family_id, count(*)::int as n from f where family_id is not null group by family_id) x
      join public.fragrance_families ff on ff.id = x.family_id
    ), '[]'::jsonb),
    'concentrations', coalesce((
      select jsonb_agg(jsonb_build_object('code', c, 'count', n) order by n desc, c)
      from (select concentration::text as c, count(*)::int as n from f group by concentration) x
    ), '[]'::jsonb),
    'genders', coalesce((
      select jsonb_agg(jsonb_build_object('code', g, 'count', n) order by n desc, g)
      from (select gender as g, count(*)::int as n from f where gender is not null group by gender) x
    ), '[]'::jsonb),
    'accords', coalesce((
      select jsonb_agg(jsonb_build_object('code', a, 'count', n) order by n desc, a)
      from (select a, count(*)::int as n from f, unnest(f.accords) as a group by a) x
    ), '[]'::jsonb),
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object('slug', slug, 'name', name, 'count', size)
                       order by size desc, name)
      from lines
    ), '[]'::jsonb)
  ) end;
$$;

revoke execute on function public.brand_profile(text) from public;
grant execute on function public.brand_profile(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Official websites verified while importing from the brands' own stores
-- (data/catalog/brand-websites.txt). Only fills empty values: never overwrites.
-- -----------------------------------------------------------------------------
update public.brands b
set website_url = v.url
from (values
  ('amouage', 'https://amouage.com'),
  ('bdk-parfums', 'https://bdkparfums.com'),
  ('carner-barcelona', 'https://www.carnerbarcelona.com'),
  ('ds-durga', 'https://dsanddurga.com'),
  ('etat-libre-d-orange', 'https://www.etatlibredorange.com'),
  ('floraiku', 'https://floraiku.com'),
  ('histoires-de-parfums', 'https://histoiresdeparfums.com'),
  ('imaginary-authors', 'https://imaginaryauthors.com'),
  ('initio', 'https://www.initioparfums.com'),
  ('issey-miyake', 'https://www.isseymiyakeparfums.com'),
  ('juliette-has-a-gun', 'https://juliettehasagun.com'),
  ('kayali', 'https://kayali.com'),
  ('maison-crivelli', 'https://maisoncrivelli.com'),
  ('memo-paris', 'https://memoparis.com'),
  ('ormonde-jayne', 'https://ormondejayne.com'),
  ('ralph-lauren', 'https://www.ralphlaurenfragrances.com'),
  ('rayhaan', 'https://rayhaanperfumes.me'),
  ('swiss-arabian', 'https://swissarabian.com'),
  ('vilhelm-parfumerie', 'https://vilhelmparfumerie.com'),
  ('xerjoff', 'https://www.xerjoff.com'),
  ('zara', 'https://www.zara.com'),
  ('zoologist', 'https://zoologistperfumes.com')
) as v(slug, url)
where b.slug = v.slug and b.website_url is null;
