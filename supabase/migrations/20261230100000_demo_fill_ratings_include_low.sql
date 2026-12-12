-- SCENTLOG: demo ratings can also cover low-confidence fragrances.
--
-- demo_fill_ratings skipped fragrances whose catalogue data has low
-- confidence. A third, optional argument (default false: same behaviour as
-- before) lets them be included, so every fragrance in the catalogue can show
-- a rating. Demo ratings stay apart from the real ones (demo_rating_*).
--
-- Two-argument callers (admin_demo_fill_ratings, the v2 seed) keep working:
-- the old version is replaced, not overloaded.

drop function if exists public.demo_fill_ratings(integer, integer);

create or replace function public.demo_fill_ratings(
  p_max_fragrances    integer default null,
  p_min_per_fragrance integer default 2,
  p_include_low       boolean default false
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted integer;
begin
  perform set_config('scentlog.demo_seed', 'on', true);

  with persona as (
    select dp.*, p.created_at as joined
    from public.demo_personas dp
    join public.profiles p on p.id = dp.profile_id and p.is_demo
  ),
  eligible as (
    select f.id, b.slug as brand_slug, b.segment::text as seg,
           coalesce(f.accords, '{}') as acc,
           (cardinality(coalesce(f.accords, '{}')) > 0
             or exists (select 1 from public.fragrance_notes n where n.fragrance_id = f.id)) as curated,
           f.demo_rating_count as have
    from public.fragrances f
    join public.brands b on b.id = f.brand_id
    where p_include_low or coalesce(f.confidence, 'medium') <> 'low'
  ),
  target as (
    select e.* from eligible e
    order by (e.have > 0), e.curated desc, e.id
    limit coalesce(p_max_fragrances, 1000000)
  ),
  cand as (
    select p.profile_id, p.bias, p.reach, p.own_rate, p.active_from, p.active_to, p.joined,
           t.id as fid, t.curated, t.have,
           ( case when t.seg = any (p.segments) then 0.35 else 0 end
           + case when t.brand_slug = any (p.liked_brands) then 0.6 else 0 end
           + least(0.75, 0.25 * cardinality(array(
               select unnest(t.acc) intersect select unnest(p.liked_accords))))
           - 0.5 * cardinality(array(
               select unnest(t.acc) intersect select unnest(p.disliked_accords)))
           ) as aff,
           ( case t.seg when 'designer' then 1.3 when 'middle_eastern' then 1.0
                        when 'niche' then 0.9 else 0.6 end
             * case when t.curated then 1.8 else 1 end ) as prominence
    from persona p cross join target t
  ),
  scored as (
    select c.*,
           public.demo_unit(c.profile_id::text || c.fid::text || ':pick') as u_pick,
           public.demo_unit(c.profile_id::text || c.fid::text || ':fill') as u_fill
    from cand c
  ),
  pass1 as (
    select s.*, (s.u_pick < s.reach * s.prominence * (0.3 + s.aff)) as picked
    from scored s
  ),
  counted as (
    select p1.*,
           count(*) filter (where p1.picked) over (partition by p1.fid) as picked_n,
           row_number() over (
             partition by p1.fid
             order by p1.picked desc, (p1.aff + 0.4 * p1.u_fill) desc, p1.profile_id
           ) as rank_in_fid
    from pass1 p1
  ),
  chosen as (
    select c.* from counted c
    where c.picked
       or c.rank_in_fid <= greatest(0, coalesce(p_min_per_fragrance, 0) - c.have - c.picked_n)
         + c.picked_n
  ),
  rated as (
    select ch.profile_id, ch.fid, ch.own_rate, ch.joined,
           least(5, greatest(0.5, round((
               3.05 + ch.bias
             + (public.demo_unit(ch.fid::text || ':quality') - 0.5) * 1.8
             + case when ch.curated then 0.1 else 0 end
             + ch.aff * 0.6
             + (public.demo_unit(ch.profile_id::text || ch.fid::text || ':noise') - 0.5) * 1.8
           ) * 2) / 2)) as rating,
           greatest(
             ch.joined + interval '2 hours',
             ch.active_from::timestamptz
               + (ch.active_to - ch.active_from) * public.demo_unit(ch.profile_id::text || ch.fid::text || ':day')
                 * interval '1 day'
               + (9 + 13 * public.demo_unit(ch.profile_id::text || ch.fid::text || ':hour')) * interval '1 hour'
           ) as ts,
           public.demo_unit(ch.profile_id::text || ch.fid::text || ':status') as u_status
    from chosen ch
  ),
  ins as (
    insert into public.user_fragrances
      (user_id, fragrance_id, status, rating, added_on, created_at, rated_at)
    select r.profile_id, r.fid,
           (case when r.rating >= 4 and r.u_status < r.own_rate then 'owned'
                 when r.rating >= 3.5 and r.u_status > 0.985 then 'finished'
                 else 'tested' end)::public.diary_status,
           r.rating, r.ts::date, r.ts, r.ts
    from rated r
    on conflict (user_id, fragrance_id) do nothing
    returning id, user_id, fragrance_id, status, rating, created_at
  ),
  feed as (
    insert into public.activity_events (actor_id, type, fragrance_id, user_fragrance_id, created_at)
    select i.user_id,
           (case when i.status = 'tested' then 'rating' else 'diary_entry' end)::public.activity_type,
           i.fragrance_id, i.id, i.created_at
    from ins i
    where public.demo_unit(i.id::text || ':feed') < 0.03
    returning 1
  )
  select count(*) into inserted from ins;

  perform set_config('scentlog.demo_seed', 'off', true);
  return inserted;
end;
$$;

revoke execute on function public.demo_fill_ratings(integer, integer, boolean)
  from public, anon, authenticated;
