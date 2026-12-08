-- Quick Log search: name + brand search that ranks exact matches first and
-- still finds results with small typos ("baccarat roug", "aventis creed").
--
--   1. every typed word appears in "name brand"   (exact / partial words)
--   2. otherwise, trigram word similarity >= 0.45  (typos)
-- Ranked by: all words present, name starts with the query, similarity,
-- popularity (diary_count). Results are capped at 20.
-- security invoker: the caller's RLS on fragrances/brands still applies.

create or replace function public.quick_search_fragrances(p_query text, p_limit integer default 8)
returns table (
  id uuid,
  slug text,
  name text,
  concentration public.fragrance_concentration,
  release_year smallint,
  image_url text,
  brand_name text,
  family_slug text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select trim(regexp_replace(public.normalize_search(left(coalesce(p_query, ''), 100)), '\s+', ' ', 'g')) as t
  ),
  w as (
    select q.t, coalesce(array_remove(string_to_array(q.t, ' '), ''), '{}') as words from q
  ),
  scored as (
    select
      f.id, f.slug, f.name, f.concentration, f.release_year, f.image_url, f.diary_count,
      b.name as brand_name, fam.slug as family_slug,
      not exists (
        select 1 from unnest(w.words) as x where strpos(f.search_text, x) = 0
      ) as all_words,
      public.normalize_search(f.name) like coalesce(w.words[1], '') || '%' as name_prefix,
      extensions.word_similarity(w.t, f.search_text) as sim,
      extensions.similarity(w.t, f.search_text) as full_sim
    from w, public.fragrances f
    join public.brands b on b.id = f.brand_id
    left join public.fragrance_families fam on fam.id = f.family_id
    where char_length(w.t) >= 2
  )
  select s.id, s.slug, s.name, s.concentration, s.release_year, s.image_url, s.brand_name, s.family_slug
  from scored s
  where s.all_words or s.sim >= 0.45
  order by s.all_words desc, s.name_prefix desc, s.full_sim desc, s.sim desc, s.diary_count desc, s.name
  limit least(greatest(coalesce(p_limit, 8), 1), 20);
$$;

revoke execute on function public.quick_search_fragrances(text, integer) from public;
grant execute on function public.quick_search_fragrances(text, integer) to anon, authenticated, service_role;
