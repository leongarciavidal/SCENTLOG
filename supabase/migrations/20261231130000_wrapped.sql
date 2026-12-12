-- =============================================================================
-- SCENTLOG Wrapped: a person's year in fragrance, computed from their own
-- diary only. One call, security invoker and keyed on auth.uid(): nobody can
-- ask for someone else's year, and private entries stay with their owner.
-- =============================================================================

create or replace function public.wrapped_year(p_year integer)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (select (select auth.uid()) as uid),
  span as (
    select make_date(p_year, 1, 1) as d0, make_date(p_year + 1, 1, 1) as d1,
           make_date(p_year, 1, 1)::timestamptz as t0, make_date(p_year + 1, 1, 1)::timestamptz as t1
  ),
  added as (
    select uf.fragrance_id, uf.status, uf.added_on
    from public.user_fragrances uf, me, span
    where uf.user_id = me.uid and uf.added_on >= span.d0 and uf.added_on < span.d1
  ),
  rated as (
    select uf.fragrance_id, uf.rating, uf.rated_at
    from public.user_fragrances uf, me, span
    where uf.user_id = me.uid and uf.rating is not null
      and uf.rated_at >= span.t0 and uf.rated_at < span.t1
  ),
  wrote as (
    select r.fragrance_id, r.created_at, char_length(r.body) as chars
    from public.reviews r, me, span
    where r.user_id = me.uid and r.created_at >= span.t0 and r.created_at < span.t1
  ),
  wore as (
    select l.fragrance_id, l.worn_on, l.occasion
    from public.diary_logs l, me, span
    where l.user_id = me.uid and l.worn_on >= span.d0 and l.worn_on < span.d1
  ),
  listed as (
    select count(*)::int as n
    from public.lists li, me, span
    where li.user_id = me.uid and li.created_at >= span.t0 and li.created_at < span.t1
  ),
  -- Every fragrance the year touched, weighted by how much it was used.
  touched as (
    select fragrance_id, sum(w)::int as w from (
      select fragrance_id, 2 as w from added where status in ('owned', 'finished')
      union all select fragrance_id, 1 from rated
      union all select fragrance_id, 2 from wrote
      union all select fragrance_id, 1 from wore
    ) t group by fragrance_id
  ),
  months as (
    select extract(month from d)::int as m, count(*)::int as n from (
      select added_on::timestamptz as d from added
      union all select rated_at from rated
      union all select created_at from wrote
      union all select worn_on::timestamptz from wore
    ) a group by 1
  ),
  brands as (
    select b.slug, b.name, count(*)::int as n, sum(t.w)::int as w
    from touched t
    join public.fragrances f on f.id = t.fragrance_id
    join public.brands b on b.id = f.brand_id
    group by b.slug, b.name
    order by w desc, n desc, b.name
    limit 5
  ),
  families as (
    select ff.slug, ff.name_en, ff.name_es, count(*)::int as n
    from touched t
    join public.fragrances f on f.id = t.fragrance_id
    join public.fragrance_families ff on ff.id = f.family_id
    group by ff.slug, ff.name_en, ff.name_es
    order by n desc, ff.slug
    limit 5
  ),
  notes as (
    select n.slug, n.name_en, n.name_es, count(distinct t.fragrance_id)::int as c
    from touched t
    join public.fragrance_notes fn on fn.fragrance_id = t.fragrance_id
    join public.notes n on n.id = fn.note_id
    group by n.slug, n.name_en, n.name_es
    having count(distinct t.fragrance_id) >= 2
    order by c desc, n.slug
    limit 8
  ),
  worn_top as (
    select fragrance_id, count(*)::int as n
    from wore group by fragrance_id
    order by n desc, max(worn_on) desc
    limit 5
  ),
  best as (
    select fragrance_id, rating
    from rated
    order by rating desc, rated_at desc
    limit 5
  )
  select jsonb_build_object(
    'year', p_year,
    'added', (select count(*) from added where status in ('owned', 'finished')),
    'wishlisted', (select count(*) from added where status = 'wishlist'),
    'discovered', (select count(*) from touched),
    'rated', (select count(*) from rated),
    'rating_avg', (select round(avg(rating), 2) from rated),
    'reviews', (select count(*) from wrote),
    'review_chars', (select coalesce(sum(chars), 0) from wrote),
    'wears', (select count(*) from wore),
    'wear_days', (select count(distinct worn_on) from wore),
    'worn_distinct', (select count(distinct fragrance_id) from wore),
    'lists', (select n from listed),
    'months', (select jsonb_agg(coalesce(m.n, 0) order by g)
               from generate_series(1, 12) g left join months m on m.m = g),
    'brands', (select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'name', name, 'count', n)), '[]') from brands),
    'families', (select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'name_en', name_en, 'name_es', name_es, 'count', n)), '[]') from families),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'name_en', name_en, 'name_es', name_es, 'count', c)), '[]') from notes),
    'most_worn', (select coalesce(jsonb_agg(jsonb_build_object('id', fragrance_id, 'count', n)), '[]') from worn_top),
    'best_rated', (select coalesce(jsonb_agg(jsonb_build_object('id', fragrance_id, 'rating', rating)), '[]') from best),
    'first_added', (select fragrance_id from added where status in ('owned', 'finished') order by added_on, fragrance_id limit 1),
    'last_added', (select fragrance_id from added where status in ('owned', 'finished') order by added_on desc, fragrance_id limit 1),
    'top_occasion', (select occasion from wore where occasion is not null group by occasion order by count(*) desc, occasion limit 1)
  )
  from me
  where me.uid is not null;
$$;

revoke execute on function public.wrapped_year(integer) from public, anon;
grant execute on function public.wrapped_year(integer) to authenticated, service_role;

-- Years with any activity, newest first (for the year switcher).
create or replace function public.wrapped_years()
returns integer[]
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(array_agg(y order by y desc), '{}') from (
    select distinct extract(year from added_on)::int as y
    from public.user_fragrances where user_id = (select auth.uid())
    union
    select distinct extract(year from worn_on)::int
    from public.diary_logs where user_id = (select auth.uid())
    union
    select distinct extract(year from created_at)::int
    from public.reviews where user_id = (select auth.uid())
  ) years;
$$;

revoke execute on function public.wrapped_years() from public, anon;
grant execute on function public.wrapped_years() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Routes that sit where a profile would (/[username]) can't be usernames:
-- "wrapped" (new) and three older routes that were missing from the list.
-- Existing rows are not re-checked by this change.
-- -----------------------------------------------------------------------------
create or replace function public.is_reserved_username(name text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(name) = any (array[
    'admin', 'administrator', 'api', 'auth', 'about', 'account', 'brands',
    'brand', 'discover', 'explore', 'feed', 'fragrances', 'fragrance', 'help',
    'home', 'lists', 'list', 'login', 'logout', 'me', 'members', 'new',
    'notes', 'perfumers', 'perfumer', 'privacy', 'profile', 'reviews',
    'review', 'scentlog', 'search', 'settings', 'signin', 'signup', 'support',
    'terms', 'user', 'users', 'en', 'es', 'diary', 'activity', 'popular',
    'journal', 'news', 'layering', 'layerings',
    'wrapped', 'notifications', 'rankings', 'cookies'
  ]);
$$;
