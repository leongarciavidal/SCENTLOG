-- =============================================================================
-- Community ratings
-- -----------------------------------------------------------------------------
-- Builds on the existing rating (user_fragrances.rating: one per user and
-- fragrance) instead of adding a parallel table.
--
--   * Scale: 0.5 to 5 in steps of 0.5 (0 was never offered by the app).
--   * rated_at: when the rating was given or last changed.
--   * Per-fragrance aggregates kept by O(1) atomic deltas:
--       rating_count, rating_sum, rating_avg (2 decimals) and rating_dist
--       (10 counters: index 1 = 0.5 stars … index 10 = 5 stars).
--     The UPDATE locks the fragrance row, so concurrent votes never get lost.
--   * Rating without a collection: a hidden "tested" entry (as reviews do).
--   * Central settings (app_settings) and ONE Bayesian function used by every
--     ranking:  W = v/(v+m)·R + m/(v+m)·C
--
-- Private entries keep counting, anonymously, in the aggregates (as before).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Scale 0.5–5. Stop (changing nothing) if any 0 rating exists, so no
--    opinion is altered without a decision.
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from public.user_fragrances where rating = 0) then
    raise exception 'Found ratings of 0: decide how to convert them before applying this migration';
  end if;
end;
$$;

alter table public.user_fragrances drop constraint user_fragrances_rating_range;
alter table public.user_fragrances add constraint user_fragrances_rating_range
  check (rating is null or (rating between 0.5 and 5 and rating * 2 = trunc(rating * 2)));

-- -----------------------------------------------------------------------------
-- 2. When the rating was given (existing ratings: the entry's creation time,
--    the closest information available).
-- -----------------------------------------------------------------------------
alter table public.user_fragrances add column rated_at timestamptz;
update public.user_fragrances set rated_at = created_at where rating is not null;

create or replace function public.user_fragrances_set_rated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.rated_at = case when new.rating is null then null else now() end;
  elsif new.rating is distinct from old.rating then
    new.rated_at = case when new.rating is null then null else now() end;
  else
    new.rated_at = old.rated_at;
  end if;
  return new;
end;
$$;

create trigger user_fragrances_set_rated_at
  before insert or update on public.user_fragrances
  for each row execute function public.user_fragrances_set_rated_at();

create index user_fragrances_rated_at_idx
  on public.user_fragrances (rated_at) where rating is not null;
create index user_fragrances_user_rated_idx
  on public.user_fragrances (user_id, rated_at desc) where rating is not null;

-- -----------------------------------------------------------------------------
-- 3. Aggregates on fragrances
-- -----------------------------------------------------------------------------
alter table public.fragrances
  add column rating_sum numeric(12, 1) not null default 0,
  add column rating_dist integer[] not null default array_fill(0, array[10]),
  add constraint fragrances_rating_dist_size check (cardinality(rating_dist) = 10);

/** 0.5 → 1 … 5 → 10 (index in rating_dist). */
create or replace function public.rating_bucket(r numeric)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case when r is null then null else (r * 2)::integer end;
$$;

/** Full recount for one fragrance (repair / verification). */
create or replace function public.recompute_fragrance_rating_stats(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.fragrances f
  set rating_count = s.cnt,
      rating_sum   = s.total,
      rating_avg   = case when s.cnt > 0 then round(s.total / s.cnt, 2) end,
      rating_dist  = s.dist,
      diary_count  = s.entries
  from (
    select
      count(uf.rating)::integer                    as cnt,
      coalesce(sum(uf.rating), 0)                  as total,
      count(*)::integer                            as entries,
      array(
        select count(x.rating)::integer
        from generate_series(1, 10) as b(i)
        left join public.user_fragrances x
          on x.fragrance_id = target and public.rating_bucket(x.rating) = b.i
        group by b.i
        order by b.i
      )                                            as dist
    from public.user_fragrances uf
    where uf.fragrance_id = target
  ) s
  where f.id = target;
$$;

-- The old full-scan helper is kept as an alias of the new one.
create or replace function public.refresh_fragrance_diary_stats(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.recompute_fragrance_rating_stats(target);
$$;

/** Applies one change in O(1): remove `old_r` (if any), add `new_r` (if any). */
create or replace function public.apply_fragrance_rating_delta(
  target uuid, old_r numeric, new_r numeric, entries_delta integer
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.fragrances f
  set rating_count = f.rating_count + d.dc,
      rating_sum   = f.rating_sum + d.ds,
      rating_avg   = case when f.rating_count + d.dc > 0
                          then round((f.rating_sum + d.ds) / (f.rating_count + d.dc), 2) end,
      rating_dist  = array(
        select v
          - case when u.i = public.rating_bucket(old_r) then 1 else 0 end
          + case when u.i = public.rating_bucket(new_r) then 1 else 0 end
        from unnest(f.rating_dist) with ordinality as u(v, i)
        order by u.i
      ),
      diary_count  = f.diary_count + entries_delta
  from (
    select
      (case when new_r is null then 0 else 1 end) - (case when old_r is null then 0 else 1 end) as dc,
      coalesce(new_r, 0) - coalesce(old_r, 0) as ds
  ) d
  where f.id = target;
$$;

revoke execute on function public.recompute_fragrance_rating_stats(uuid) from public, anon, authenticated;
revoke execute on function public.refresh_fragrance_diary_stats(uuid) from public, anon, authenticated;
revoke execute on function public.apply_fragrance_rating_delta(uuid, numeric, numeric, integer)
  from public, anon, authenticated;

-- Backfill every fragrance from the stored ratings.
select public.recompute_fragrance_rating_stats(id) from public.fragrances;

-- -----------------------------------------------------------------------------
-- 4. Collection trigger: deltas instead of full scans; a rating-only entry
--    shows as a "rating" event (not as "added to collection").
-- -----------------------------------------------------------------------------
create or replace function public.on_user_fragrance_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.apply_fragrance_rating_delta(new.fragrance_id, null, new.rating, 1);
  elsif tg_op = 'DELETE' then
    perform public.apply_fragrance_rating_delta(old.fragrance_id, old.rating, null, -1);
  elsif old.fragrance_id <> new.fragrance_id then
    perform public.apply_fragrance_rating_delta(old.fragrance_id, old.rating, null, -1);
    perform public.apply_fragrance_rating_delta(new.fragrance_id, null, new.rating, 1);
  elsif new.rating is distinct from old.rating then
    perform public.apply_fragrance_rating_delta(new.fragrance_id, old.rating, new.rating, 0);
  end if;

  -- Activity
  if tg_op = 'INSERT' and not new.is_private then
    if new.status = 'tested' then
      if new.rating is not null then
        insert into public.activity_events (actor_id, type, fragrance_id, user_fragrance_id)
        values (new.user_id, 'rating', new.fragrance_id, new.id);
      end if;
    else
      insert into public.activity_events (actor_id, type, fragrance_id, user_fragrance_id)
      values (new.user_id, 'diary_entry', new.fragrance_id, new.id);
    end if;
  elsif tg_op = 'UPDATE' and new.is_private and not old.is_private then
    delete from public.activity_events where user_fragrance_id = new.id;
  elsif tg_op = 'UPDATE' and not new.is_private
        and new.rating is not null and new.rating is distinct from old.rating then
    delete from public.activity_events where user_fragrance_id = new.id and type = 'rating';
    insert into public.activity_events (actor_id, type, fragrance_id, user_fragrance_id)
    values (new.user_id, 'rating', new.fragrance_id, new.id);
  elsif tg_op = 'UPDATE' and new.rating is null and old.rating is not null then
    delete from public.activity_events where user_fragrance_id = new.id and type = 'rating';
  end if;

  return coalesce(new, old);
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Rate / unrate (the user always comes from the session: auth.uid())
-- -----------------------------------------------------------------------------
create or replace function public.rate_fragrance(p_fragrance_id uuid, p_rating numeric)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if p_rating is null then
    update public.user_fragrances set rating = null
    where user_id = uid and fragrance_id = p_fragrance_id;
    -- A hidden entry that only held the rating has no other purpose.
    delete from public.user_fragrances uf
    where uf.user_id = uid and uf.fragrance_id = p_fragrance_id and uf.status = 'tested'
      and uf.rating is null
      and not exists (
        select 1 from public.reviews r where r.user_id = uid and r.fragrance_id = p_fragrance_id
      );
    return;
  end if;

  if not (p_rating between 0.5 and 5 and p_rating * 2 = trunc(p_rating * 2)) then
    raise exception 'rating must be 0.5–5 in steps of 0.5' using errcode = '22023';
  end if;

  insert into public.user_fragrances (user_id, fragrance_id, status, rating)
  values (uid, p_fragrance_id, 'tested', p_rating)
  on conflict (user_id, fragrance_id) do update set rating = excluded.rating;
end;
$$;

revoke execute on function public.rate_fragrance(uuid, numeric) from public, anon;
grant execute on function public.rate_fragrance(uuid, numeric) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Central settings + the Bayesian score
-- -----------------------------------------------------------------------------
create table public.app_settings (
  key         text primary key,
  value       numeric not null,
  description text
);

insert into public.app_settings (key, value, description) values
  ('ranking_min_votes', 100, 'm for all-time rankings (Bayesian average)'),
  ('ranking_min_votes_year', 30, 'm for "best of this year" rankings'),
  ('ranking_min_votes_month', 10, 'm for "best of this month" rankings');

alter table public.app_settings enable row level security;
create policy "Settings are public" on public.app_settings
  for select to anon, authenticated using (true);
revoke all on public.app_settings from anon, authenticated;
grant select on public.app_settings to anon, authenticated;
grant all on public.app_settings to service_role;

create or replace function public.app_setting(p_key text)
returns numeric
language sql
stable
set search_path = ''
as $$
  select value from public.app_settings where key = p_key;
$$;

/**
 * THE Bayesian average. v = votes, r = real mean, m = reference votes,
 * c = mean of all ratings. NULL when there are no votes.
 */
create or replace function public.bayesian_rating(v integer, r numeric, m numeric, c numeric)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case
    when v is null or v <= 0 or r is null then null
    when c is null then r
    else (v::numeric / (v + m)) * r + (m / (v + m)) * c
  end;
$$;

/** C: the mean of every stored rating (from the per-fragrance sums). */
create or replace function public.community_mean_rating()
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select case when sum(rating_count) > 0 then sum(rating_sum) / sum(rating_count) end
  from public.fragrances
  where rating_count > 0;
$$;

grant execute on function public.app_setting(text), public.bayesian_rating(integer, numeric, numeric, numeric),
  public.community_mean_rating() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. Rankings
--   best     all-time, Bayesian (m = ranking_min_votes, C = community mean)
--   popular  number of ratings (ties: Bayesian score)
--   new      like "best", released this year or last year
--   year / month  ratings given in the current calendar year / month only:
--            R and v from that period, C = mean of that period's ratings,
--            m = ranking_min_votes_year / _month
-- Fragrances without ratings never appear. Returns aggregates only.
-- -----------------------------------------------------------------------------
create or replace function public.fragrance_rankings(
  p_kind          text,
  p_brand         text default null,
  p_family        text default null,
  p_concentration public.fragrance_concentration default null,
  p_gender        text default null,
  p_limit         integer default 50,
  p_offset        integer default 0
)
returns table (
  fragrance_id uuid,
  votes        integer,
  average      numeric,
  score        numeric,
  total        bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_m     numeric;
  v_c     numeric;
  v_start timestamptz;
begin
  if p_kind not in ('best', 'popular', 'new', 'year', 'month') then
    raise exception 'unknown ranking %', p_kind using errcode = '22023';
  end if;
  p_limit := least(greatest(coalesce(p_limit, 50), 1), 100);
  p_offset := least(greatest(coalesce(p_offset, 0), 0), 10000);

  if p_kind in ('year', 'month') then
    v_start := date_trunc(p_kind, now());
    v_m := public.app_setting(case when p_kind = 'year'
                                   then 'ranking_min_votes_year' else 'ranking_min_votes_month' end);
    select avg(uf.rating) into v_c
    from public.user_fragrances uf
    where uf.rating is not null and uf.rated_at >= v_start;

    return query
    with period as (
      select uf.fragrance_id as fid, count(*)::integer as v, avg(uf.rating) as r
      from public.user_fragrances uf
      where uf.rating is not null and uf.rated_at >= v_start
      group by uf.fragrance_id
    ), scored as (
      select p.fid, p.v, p.r, public.bayesian_rating(p.v, p.r, v_m, v_c) as w
      from period p
      join public.fragrances f on f.id = p.fid
      join public.brands b on b.id = f.brand_id
      left join public.fragrance_families fam on fam.id = f.family_id
      where (p_brand is null or b.slug = p_brand)
        and (p_family is null or fam.slug = p_family)
        and (p_concentration is null or f.concentration = p_concentration)
        and (p_gender is null or f.gender = p_gender)
    )
    select s.fid, s.v, round(s.r, 2), round(s.w, 4), count(*) over ()
    from scored s
    order by s.w desc, s.v desc, s.fid
    limit p_limit offset p_offset;
    return;
  end if;

  v_m := public.app_setting('ranking_min_votes');
  v_c := public.community_mean_rating();

  return query
  with scored as (
    select f.id as fid, f.rating_count as v, f.rating_avg as r,
           public.bayesian_rating(f.rating_count, f.rating_sum / f.rating_count, v_m, v_c) as w
    from public.fragrances f
    join public.brands b on b.id = f.brand_id
    left join public.fragrance_families fam on fam.id = f.family_id
    where f.rating_count > 0
      and (p_kind <> 'new' or f.release_year >= extract(year from now())::integer - 1)
      and (p_brand is null or b.slug = p_brand)
      and (p_family is null or fam.slug = p_family)
      and (p_concentration is null or f.concentration = p_concentration)
      and (p_gender is null or f.gender = p_gender)
  )
  select s.fid, s.v, s.r, round(s.w, 4), count(*) over ()
  from scored s
  order by case when p_kind = 'popular' then s.v else 0 end desc, s.w desc, s.v desc, s.fid
  limit p_limit offset p_offset;
end;
$$;

revoke execute on function public.fragrance_rankings(text, text, text, public.fragrance_concentration, text, integer, integer) from public;
grant execute on function public.fragrance_rankings(text, text, text, public.fragrance_concentration, text, integer, integer)
  to anon, authenticated;

create index fragrances_rating_count_idx on public.fragrances (rating_count desc) where rating_count > 0;
