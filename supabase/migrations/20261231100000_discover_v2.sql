-- =============================================================================
-- Discover v2: community signals, exploration facets, wear votes and
-- personal recommendations.
--
-- Only authentic activity counts here (profiles that are neither demo nor
-- test accounts), and only what is already public: private diary entries and
-- logs never feed a signal. Every function returns ids and counts, never who
-- did what, so security definer is safe and keeps the queries indexable.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Reviews: optional season and time-of-day votes
-- -----------------------------------------------------------------------------
alter table public.reviews
  add column if not exists seasons text[] not null default '{}',
  add column if not exists times   text[] not null default '{}';

alter table public.reviews
  add constraint reviews_seasons_valid check (
    seasons <@ array['spring', 'summer', 'autumn', 'winter']::text[]
    and cardinality(seasons) <= 4
  ),
  add constraint reviews_times_valid check (
    times <@ array['day', 'night']::text[]
    and cardinality(times) <= 2
  );

-- Reviews use column-level grants: authors may write these two as well.
grant insert (seasons, times), update (seasons, times) on public.reviews to authenticated;

comment on column public.reviews.seasons is 'Seasons the reviewer recommends it for (optional).';
comment on column public.reviews.times is 'Day and/or night, as recommended by the reviewer (optional).';

-- -----------------------------------------------------------------------------
-- 2. Search scales past a few thousand fragrances: trigram index on the
--    normalised search text (used by ILIKE '%word%' in the catalogue).
-- -----------------------------------------------------------------------------
create index if not exists fragrances_search_text_trgm_idx
  on public.fragrances using gin (search_text extensions.gin_trgm_ops);

-- Activity by fragrance and time (signals below read recent windows).
create index if not exists activity_events_fragrance_recent_idx
  on public.activity_events (created_at desc, fragrance_id)
  where fragrance_id is not null;

-- -----------------------------------------------------------------------------
-- 3. Wear votes: how authentic reviewers say a fragrance is best worn.
-- -----------------------------------------------------------------------------
create or replace function public.fragrance_wear_votes(p_fragrance_id uuid)
returns table (
  voters integer, spring integer, summer integer, autumn integer, winter integer,
  day integer, night integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(*) filter (where cardinality(r.seasons) > 0 or cardinality(r.times) > 0)::integer,
    count(*) filter (where 'spring' = any (r.seasons))::integer,
    count(*) filter (where 'summer' = any (r.seasons))::integer,
    count(*) filter (where 'autumn' = any (r.seasons))::integer,
    count(*) filter (where 'winter' = any (r.seasons))::integer,
    count(*) filter (where 'day' = any (r.times))::integer,
    count(*) filter (where 'night' = any (r.times))::integer
  from public.reviews r
  join public.profiles p on p.id = r.user_id and not p.is_demo and not p.is_test
  where r.fragrance_id = p_fragrance_id;
$$;

revoke execute on function public.fragrance_wear_votes(uuid) from public;
grant execute on function public.fragrance_wear_votes(uuid) to anon, authenticated, service_role;

/**
 * Fragrances recommended for a season and/or time of day: at least two
 * authentic reviewers voted for it and at least half of those who voted agree.
 */
create or replace function public.fragrances_for_wear(p_season text default null, p_time text default null)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with v as (
    select r.fragrance_id,
           count(*) filter (where cardinality(r.seasons) > 0) as season_voters,
           count(*) filter (where p_season = any (r.seasons)) as season_yes,
           count(*) filter (where cardinality(r.times) > 0) as time_voters,
           count(*) filter (where p_time = any (r.times)) as time_yes
    from public.reviews r
    join public.profiles p on p.id = r.user_id and not p.is_demo and not p.is_test
    where cardinality(r.seasons) > 0 or cardinality(r.times) > 0
    group by r.fragrance_id
  )
  select v.fragrance_id from v
  where (p_season is null or (v.season_yes >= 2 and v.season_yes * 2 >= v.season_voters))
    and (p_time is null or (v.time_yes >= 2 and v.time_yes * 2 >= v.time_voters));
$$;

revoke execute on function public.fragrances_for_wear(text, text) from public;
grant execute on function public.fragrances_for_wear(text, text) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 4. Community signals for Discover (authentic, public activity only).
--    Returns {week, reviewed, rising, collected, gems, brands}; each list is
--    ranked and carries its count so the page can say what the number means.
-- -----------------------------------------------------------------------------
create or replace function public.discover_signals(p_limit integer default 10)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with lim as (select least(greatest(coalesce(p_limit, 10), 1), 24) as n),
  ev as (
    select a.fragrance_id, a.actor_id, a.created_at
    from public.activity_events a
    join public.profiles p on p.id = a.actor_id and not p.is_demo and not p.is_test
    where a.fragrance_id is not null
      and a.created_at > now() - interval '28 days'
      and a.type in ('diary_entry', 'rating', 'review', 'diary_log', 'fragrance_like', 'favorite')
      and (a.user_fragrance_id is null or exists (
        select 1 from public.user_fragrances uf
        where uf.id = a.user_fragrance_id and not uf.is_private))
      and (a.diary_log_id is null or exists (
        select 1 from public.diary_logs d
        where d.id = a.diary_log_id and not d.is_private))
  ),
  per_fragrance as (
    select fragrance_id,
           count(distinct actor_id) filter (where created_at > now() - interval '7 days') as week,
           count(distinct actor_id) filter (where created_at > now() - interval '14 days') as cur,
           count(distinct actor_id) filter (where created_at <= now() - interval '14 days') as prev
    from ev group by fragrance_id
  ),
  week as (
    select fragrance_id as id, week as n from per_fragrance
    where week >= 2 order by week desc, cur desc, fragrance_id limit (select n from lim)
  ),
  rising as (
    select fragrance_id as id, cur as n, prev from per_fragrance
    where cur >= 2 and cur > prev order by (cur - prev) desc, cur desc, fragrance_id
    limit (select n from lim)
  ),
  reviewed as (
    select r.fragrance_id as id, count(*) as n
    from public.reviews r
    join public.profiles p on p.id = r.user_id and not p.is_demo and not p.is_test
    where r.created_at > now() - interval '30 days'
    group by r.fragrance_id
    order by count(*) desc, max(r.created_at) desc
    limit (select n from lim)
  ),
  collected as (
    select uf.fragrance_id as id, count(*) as n
    from public.user_fragrances uf
    join public.profiles p on p.id = uf.user_id and not p.is_demo and not p.is_test
    where uf.status = 'owned' and not uf.is_private
    group by uf.fragrance_id
    having count(*) >= 2
    order by count(*) desc, uf.fragrance_id
    limit (select n from lim)
  ),
  -- Well rated (community mean of 4 or more from at least 3 ratings) and
  -- little known: few people have it in their diary.
  gems as (
    select f.id, f.rating_count as n
    from public.fragrances f
    join public.brands b on b.id = f.brand_id
    where f.rating_count >= 3 and f.rating_avg >= 4 and f.diary_count <= 12
      and coalesce(b.segment, '') <> 'mass'
    order by f.rating_avg desc, f.rating_count desc, f.id
    limit (select n from lim)
  ),
  brand_ev as (
    select f.brand_id,
           count(distinct ev.actor_id) filter (where ev.created_at > now() - interval '14 days') as cur,
           count(distinct ev.actor_id) filter (where ev.created_at <= now() - interval '14 days') as prev
    from ev join public.fragrances f on f.id = ev.fragrance_id
    group by f.brand_id
  ),
  brands as (
    select b.slug, b.name, be.cur as n, be.prev
    from brand_ev be join public.brands b on b.id = be.brand_id
    where be.cur >= 2 and be.cur > be.prev
    order by (be.cur - be.prev) desc, be.cur desc, b.name
    limit 8
  )
  select jsonb_build_object(
    'week',      coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', n)) from week), '[]'),
    'rising',    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', n, 'prev', prev)) from rising), '[]'),
    'reviewed',  coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', n)) from reviewed), '[]'),
    'collected', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', n)) from collected), '[]'),
    'gems',      coalesce((select jsonb_agg(jsonb_build_object('id', id, 'n', n)) from gems), '[]'),
    'brands',    coalesce((select jsonb_agg(jsonb_build_object('slug', slug, 'name', name, 'n', n, 'prev', prev)) from brands), '[]')
  );
$$;

revoke execute on function public.discover_signals(integer) from public;
grant execute on function public.discover_signals(integer) to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5. Facets to explore the catalogue by: families, notes, countries,
--    concentrations and (when reviewers have voted) seasons and times.
-- -----------------------------------------------------------------------------
create or replace function public.discover_facets()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'families', coalesce((
      select jsonb_agg(x order by x->>'count' desc) from (
        select jsonb_build_object('slug', fam.slug, 'name_en', fam.name_en, 'name_es', fam.name_es,
                                  'count', count(f.id)) as x
        from public.fragrance_families fam
        join public.fragrances f on f.family_id = fam.id
        group by fam.id having count(f.id) > 0
      ) s), '[]'),
    'notes', coalesce((
      select jsonb_agg(x) from (
        select jsonb_build_object('slug', n.slug, 'name_en', n.name_en, 'name_es', n.name_es,
                                  'count', count(distinct fn.fragrance_id)) as x
        from public.notes n
        join public.fragrance_notes fn on fn.note_id = n.id
        group by n.id
        order by count(distinct fn.fragrance_id) desc, n.slug
        limit 30
      ) s), '[]'),
    'countries', coalesce((
      select jsonb_agg(x order by (x->>'fragrances')::int desc) from (
        select jsonb_build_object('code', b.country, 'brands', count(distinct b.id),
                                  'fragrances', count(f.id)) as x
        from public.brands b
        join public.fragrances f on f.brand_id = b.id
        where b.country is not null
        group by b.country
      ) s), '[]'),
    'concentrations', coalesce((
      select jsonb_agg(jsonb_build_object('code', c, 'count', n) order by n desc) from (
        select f.concentration::text as c, count(*) as n
        from public.fragrances f where f.concentration <> 'other'
        group by f.concentration
      ) s), '[]'),
    'wear', jsonb_build_object(
      'spring', (select count(*) from public.fragrances_for_wear('spring', null)),
      'summer', (select count(*) from public.fragrances_for_wear('summer', null)),
      'autumn', (select count(*) from public.fragrances_for_wear('autumn', null)),
      'winter', (select count(*) from public.fragrances_for_wear('winter', null)),
      'day',    (select count(*) from public.fragrances_for_wear(null, 'day')),
      'night',  (select count(*) from public.fragrances_for_wear(null, 'night'))
    )
  );
$$;

revoke execute on function public.discover_facets() from public;
grant execute on function public.discover_facets() to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 6. Personal recommendations from the signed-in user's own activity.
--    Taste = fragrances they rated 4 or more, their top four, and owned or
--    finished ones they did not rate below 3. Candidates are everything they
--    have not logged yet, scored by shared family, accords, notes and house.
--    Each result says why ("seed": the liked fragrance it is closest to, and
--    the strongest shared trait). Nothing is returned below 3 seeds.
--    Security invoker: it reads the caller's own rows through RLS.
-- -----------------------------------------------------------------------------
create or replace function public.recommend_fragrances(p_limit integer default 10)
returns table (
  fragrance_id uuid,
  score numeric,
  seed_id uuid,
  reason text,
  reason_slug text,
  seeds integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with me as (select (select auth.uid()) as uid),
  mine as (
    select uf.fragrance_id, uf.rating, uf.status
    from public.user_fragrances uf, me where uf.user_id = me.uid
  ),
  seed as (
    select fragrance_id, coalesce(rating, 4)::numeric as w from mine
    where rating >= 4 or (rating is null and status in ('owned', 'finished'))
    union
    select pf.fragrance_id, 4.5 from public.profile_favorites pf, me where pf.user_id = me.uid
  ),
  seed_n as (select count(distinct fragrance_id)::integer as n from seed),
  t_family as (
    select f.family_id, sum(s.w) as w from seed s join public.fragrances f on f.id = s.fragrance_id
    where f.family_id is not null group by f.family_id
  ),
  t_accord as (
    select a.accord, sum(s.w) as w
    from seed s join public.fragrances f on f.id = s.fragrance_id, unnest(f.accords) as a(accord)
    group by a.accord
  ),
  t_note as (
    select fn.note_id, sum(s.w) as w
    from seed s join public.fragrance_notes fn on fn.fragrance_id = s.fragrance_id
    group by fn.note_id
  ),
  t_brand as (
    select f.brand_id, sum(s.w) as w from seed s join public.fragrances f on f.id = s.fragrance_id
    group by f.brand_id
  ),
  total as (select greatest(sum(w), 1) as w from seed),
  cand as (
    select f.id, f.family_id, f.brand_id, f.accords, f.diary_count, f.rating_avg
    from public.fragrances f
    where not exists (select 1 from mine m where m.fragrance_id = f.id)
      and coalesce(f.confidence, '') <> 'low'
      and (select n from seed_n) >= 3
  ),
  note_score as (
    select fn.fragrance_id, sum(tn.w) as w
    from public.fragrance_notes fn join t_note tn on tn.note_id = fn.note_id
    group by fn.fragrance_id
  ),
  accord_score as (
    select c.id, sum(ta.w) as w
    from cand c cross join lateral unnest(c.accords) as a(accord)
    join t_accord ta on ta.accord = a.accord
    group by c.id
  ),
  scored as (
    select c.id, (
      coalesce(tf.w, 0) / t.w * 3
      + coalesce(acs.w, 0) / t.w
      + coalesce(ns.w, 0) / t.w * 0.35
      + coalesce(tb.w, 0) / t.w * 1.2
      + ln(1 + c.diary_count) * 0.05
      + coalesce(c.rating_avg - 3, 0) * 0.1)::numeric as score
    from cand c
    cross join total t
    left join t_family tf on tf.family_id = c.family_id
    left join t_brand tb on tb.brand_id = c.brand_id
    left join note_score ns on ns.fragrance_id = c.id
    left join accord_score acs on acs.id = c.id
  ),
  top as (
    select * from scored where score > 0.5 order by score desc, id limit least(greatest(coalesce(p_limit, 10), 1), 24)
  )
  select top.id, round(top.score, 3),
    best.seed_id,
    coalesce(best.reason, 'family'),
    best.reason_slug,
    (select n from seed_n)
  from top
  left join lateral (
    -- The liked fragrance that shares most with this one, and what they share.
    select s.fragrance_id as seed_id,
      case
        when sn.note_slug is not null then 'note'
        when sf.family_id = cf.family_id then 'family'
        when sf.brand_id = cf.brand_id then 'brand'
        else 'accord'
      end as reason,
      case
        when sn.note_slug is not null then sn.note_slug
        when sf.family_id = cf.family_id then fam.slug
        when sf.brand_id = cf.brand_id then null
        else (select a from unnest(sf.accords) a where a = any (cf.accords) limit 1)
      end as reason_slug,
      (select count(*) from public.fragrance_notes a join public.fragrance_notes b
         on b.note_id = a.note_id and b.fragrance_id = top.id where a.fragrance_id = s.fragrance_id)
      + case when sf.family_id = cf.family_id then 2 else 0 end
      + cardinality(array(select unnest(sf.accords) intersect select unnest(cf.accords))) as overlap
    from seed s
    join public.fragrances sf on sf.id = s.fragrance_id
    join public.fragrances cf on cf.id = top.id
    left join public.fragrance_families fam on fam.id = cf.family_id
    left join lateral (
      select n.slug as note_slug from public.fragrance_notes a
      join public.fragrance_notes b on b.note_id = a.note_id and b.fragrance_id = top.id
      join public.notes n on n.id = a.note_id
      where a.fragrance_id = s.fragrance_id
      -- The most distinctive shared note (musk or bergamot explain little).
      order by (select count(*) from public.fragrance_notes x where x.note_id = a.note_id), n.slug
      limit 1
    ) sn on true
    order by overlap desc, s.w desc, s.fragrance_id
    limit 1
  ) best on true
  order by top.score desc, top.id;
$$;

revoke execute on function public.recommend_fragrances(integer) from public, anon;
grant execute on function public.recommend_fragrances(integer) to authenticated, service_role;

/** How many fragrances feed the caller's recommendations (to explain an empty state). */
create or replace function public.recommendation_seed_count()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(distinct fragrance_id)::integer from (
    select uf.fragrance_id from public.user_fragrances uf
    where uf.user_id = (select auth.uid())
      and (uf.rating >= 4 or (uf.rating is null and uf.status in ('owned', 'finished')))
    union
    select pf.fragrance_id from public.profile_favorites pf where pf.user_id = (select auth.uid())
  ) s;
$$;

revoke execute on function public.recommendation_seed_count() from public, anon;
grant execute on function public.recommendation_seed_count() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 7. Instant search companions: houses and notes, typo tolerant.
-- -----------------------------------------------------------------------------
create or replace function public.quick_search_brands(p_query text, p_limit integer default 4)
returns table (slug text, name text, country text, fragrances integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select public.normalize_search(left(coalesce(p_query, ''), 100)) as t)
  select b.slug, b.name, b.country,
         (select count(*)::integer from public.fragrances f where f.brand_id = b.id)
  from q, public.brands b
  where char_length(q.t) >= 2
    and (public.normalize_search(b.name) like '%' || q.t || '%'
         or extensions.word_similarity(q.t, public.normalize_search(b.name)) >= 0.5)
  order by public.normalize_search(b.name) like q.t || '%' desc,
           extensions.similarity(q.t, public.normalize_search(b.name)) desc, b.name
  limit least(greatest(coalesce(p_limit, 4), 1), 10);
$$;

revoke execute on function public.quick_search_brands(text, integer) from public;
grant execute on function public.quick_search_brands(text, integer) to anon, authenticated, service_role;

create or replace function public.quick_search_notes(p_query text, p_limit integer default 4)
returns table (slug text, name_en text, name_es text)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select public.normalize_search(left(coalesce(p_query, ''), 100)) as t)
  select n.slug, n.name_en, n.name_es
  from q, public.notes n
  where char_length(q.t) >= 3
    and (public.normalize_search(n.name_en) like q.t || '%'
         or public.normalize_search(coalesce(n.name_es, '')) like q.t || '%'
         or extensions.similarity(q.t, public.normalize_search(n.name_en)) >= 0.45
         or extensions.similarity(q.t, public.normalize_search(coalesce(n.name_es, ''))) >= 0.45)
    and exists (select 1 from public.fragrance_notes fn where fn.note_id = n.id)
  order by greatest(extensions.similarity(q.t, public.normalize_search(n.name_en)),
                    extensions.similarity(q.t, public.normalize_search(coalesce(n.name_es, '')))) desc,
           n.slug
  limit least(greatest(coalesce(p_limit, 4), 1), 10);
$$;

revoke execute on function public.quick_search_notes(text, integer) from public;
grant execute on function public.quick_search_notes(text, integer) to anon, authenticated, service_role;
