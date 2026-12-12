-- =============================================================================
-- SCENTLOG — Demo content v2: provenance, separate aggregates, generator
-- -----------------------------------------------------------------------------
-- Every row of community content belongs to a profile, and the profile says
-- where it comes from:
--   authentic   is_demo = false and is_test = false  (real people)
--   demo        is_demo = true   example accounts written by the team
--   test        is_test = true   accounts used for testing/development
--
-- 1. profiles.is_test (only the database owner can set it, like is_demo).
-- 2. The community aggregates on fragrances (rating_count/sum/avg/dist,
--    diary_count) now count AUTHENTIC accounts only, so the real mean, the
--    global mean C, the Bayesian score and every ranking ignore demo and test
--    ratings. Demo ratings get their own columns (demo_rating_*), shown in
--    the app only with an explicit "demo" label. Test ratings count nowhere.
-- 3. Changing is_demo / is_test recounts that account's fragrances.
-- 4. demo_personas: the taste of each demo account, used by the generator.
-- 5. demo_fill_ratings(): deterministic, idempotent rating generator for demo
--    accounts. It only adds what is missing (never updates or deletes), so it
--    can run again after new fragrances arrive.
-- 6. admin_demo_coverage() / admin_demo_fill_ratings(): internal panel.
-- See docs/contenido-demo.md.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Test accounts
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column is_test boolean not null default false,
  add constraint profiles_demo_or_test check (not (is_demo and is_test));

comment on column public.profiles.is_test is
  'Account used for testing or development. Its ratings count in no average. Set by the database owner only.';

create index profiles_is_test_idx on public.profiles (is_test) where is_test;

/** 'authentic' | 'demo' | 'test' for an account (null if it does not exist). */
create or replace function public.profile_origin(uid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p.is_demo then 'demo' when p.is_test then 'test' else 'authentic' end
  from public.profiles p where p.id = uid;
$$;

revoke execute on function public.profile_origin(uuid) from public, anon, authenticated;

/**
 * True while a demo seed runs in this transaction AND the row belongs to a
 * demo account. Only scripts run by the database owner and the admin-only
 * generator below set the flag; app users cannot run SQL.
 */
create or replace function public.demo_seed_active(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(current_setting('scentlog.demo_seed', true), '') = 'on'
     and coalesce((select p.is_demo from public.profiles p where p.id = uid), false);
$$;

revoke execute on function public.demo_seed_active(uuid) from public;
-- Called by triggers that run as the user (it only reads public facts).
grant execute on function public.demo_seed_active(uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Aggregates
-- -----------------------------------------------------------------------------
alter table public.fragrances
  add column demo_rating_count integer not null default 0,
  add column demo_rating_sum numeric(12, 1) not null default 0,
  add column demo_rating_avg numeric(3, 2),
  add column demo_entry_count integer not null default 0;

comment on column public.fragrances.rating_avg is
  'Mean rating from AUTHENTIC accounts only (demo and test accounts excluded).';
comment on column public.fragrances.demo_rating_avg is
  'Mean rating from demo accounts. Never mixed with the community mean; shown only labelled as demo.';

/** Full recount for one fragrance (repair / verification). */
create or replace function public.recompute_fragrance_rating_stats(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  with e as (
    select uf.rating,
           case when p.is_demo then 'demo' when p.is_test then 'test' else 'authentic' end as origin
    from public.user_fragrances uf
    join public.profiles p on p.id = uf.user_id
    where uf.fragrance_id = target
  )
  update public.fragrances f
  set rating_count      = s.cnt,
      rating_sum        = s.total,
      rating_avg        = case when s.cnt > 0 then round(s.total / s.cnt, 2) end,
      rating_dist       = s.dist,
      diary_count       = s.entries,
      demo_rating_count = s.dcnt,
      demo_rating_sum   = s.dtotal,
      demo_rating_avg   = case when s.dcnt > 0 then round(s.dtotal / s.dcnt, 2) end,
      demo_entry_count  = s.dentries
  from (
    select
      (select count(rating)::integer from e where origin = 'authentic')            as cnt,
      (select coalesce(sum(rating), 0) from e where origin = 'authentic')          as total,
      (select count(*)::integer from e where origin = 'authentic')                 as entries,
      array(
        select (select count(*)::integer from e
                where origin = 'authentic' and public.rating_bucket(e.rating) = b.i)
        from generate_series(1, 10) as b(i)
        order by b.i
      )                                                                            as dist,
      (select count(rating)::integer from e where origin = 'demo')                 as dcnt,
      (select coalesce(sum(rating), 0) from e where origin = 'demo')               as dtotal,
      (select count(*)::integer from e where origin = 'demo')                      as dentries
  ) s
  where f.id = target;
$$;

/** O(1) change of the demo aggregates. */
create or replace function public.apply_fragrance_demo_rating_delta(
  target uuid, old_r numeric, new_r numeric, entries_delta integer
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.fragrances f
  set demo_rating_count = f.demo_rating_count + d.dc,
      demo_rating_sum   = f.demo_rating_sum + d.ds,
      demo_rating_avg   = case when f.demo_rating_count + d.dc > 0
                               then round((f.demo_rating_sum + d.ds) / (f.demo_rating_count + d.dc), 2) end,
      demo_entry_count  = f.demo_entry_count + entries_delta
  from (
    select
      (case when new_r is null then 0 else 1 end) - (case when old_r is null then 0 else 1 end) as dc,
      coalesce(new_r, 0) - coalesce(old_r, 0) as ds
  ) d
  where f.id = target;
$$;

revoke execute on function public.recompute_fragrance_rating_stats(uuid) from public, anon, authenticated;
revoke execute on function public.apply_fragrance_demo_rating_delta(uuid, numeric, numeric, integer)
  from public, anon, authenticated;

/** Routes one change to the authentic or demo aggregates (test: nowhere). */
create or replace function public.apply_rating_change(
  uid uuid, target uuid, old_r numeric, new_r numeric, entries_delta integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  origin text := public.profile_origin(uid);
begin
  if origin = 'demo' then
    perform public.apply_fragrance_demo_rating_delta(target, old_r, new_r, entries_delta);
  elsif origin = 'authentic' or origin is null then
    perform public.apply_fragrance_rating_delta(target, old_r, new_r, entries_delta);
  end if;
end;
$$;

revoke execute on function public.apply_rating_change(uuid, uuid, numeric, numeric, integer)
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Collection trigger: same behaviour as before, aggregates routed by origin;
-- demo seeds skip the activity feed (they add a curated sample themselves).
-- -----------------------------------------------------------------------------
create or replace function public.on_user_fragrance_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  seeding boolean := public.demo_seed_active(coalesce(new.user_id, old.user_id));
begin
  if tg_op = 'INSERT' then
    perform public.apply_rating_change(new.user_id, new.fragrance_id, null, new.rating, 1);
  elsif tg_op = 'DELETE' then
    perform public.apply_rating_change(old.user_id, old.fragrance_id, old.rating, null, -1);
  elsif old.fragrance_id <> new.fragrance_id then
    perform public.apply_rating_change(old.user_id, old.fragrance_id, old.rating, null, -1);
    perform public.apply_rating_change(new.user_id, new.fragrance_id, null, new.rating, 1);
  elsif new.rating is distinct from old.rating then
    perform public.apply_rating_change(new.user_id, new.fragrance_id, old.rating, new.rating, 0);
  end if;

  if seeding then
    return coalesce(new, old);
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

-- Demo seeds may set the historical rating date; everyone else gets now().
create or replace function public.user_fragrances_set_rated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.rating is not null and new.rated_at is not null
       and public.demo_seed_active(new.user_id) then
      return new;
    end if;
    new.rated_at = case when new.rating is null then null else now() end;
  elsif new.rating is distinct from old.rating then
    if new.rating is not null and new.rated_at is distinct from old.rated_at
       and new.rated_at is not null and public.demo_seed_active(new.user_id) then
      return new;
    end if;
    new.rated_at = case when new.rating is null then null else now() end;
  else
    new.rated_at = old.rated_at;
  end if;
  return new;
end;
$$;

-- Rate limits protect against people, not against a demo seed.
create or replace function public.enforce_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_rows int := tg_argv[0]::int;
  time_window interval := tg_argv[1]::interval;
  user_column text := tg_argv[2];
  uid uuid;
  recent int;
begin
  if coalesce((select auth.jwt()) ->> 'role', '') <> 'authenticated' then
    return new;
  end if;

  execute format('select ($1).%I', user_column) into uid using new;
  if public.demo_seed_active(uid) then
    return new;
  end if;

  execute format(
    'select count(*) from %I.%I where %I = $1 and created_at > now() - $2',
    tg_table_schema, tg_table_name, user_column
  ) into recent using uid, time_window;

  if recent >= max_rows then
    raise exception 'rate limit exceeded' using errcode = 'P0001', hint = 'rate_limited';
  end if;
  return new;
end;
$$;

revoke execute on function public.enforce_rate_limit() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Changing an account's origin recounts its fragrances
-- -----------------------------------------------------------------------------
create or replace function public.on_profile_origin_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recompute_fragrance_rating_stats(uf.fragrance_id)
  from public.user_fragrances uf
  where uf.user_id = new.id;
  return new;
end;
$$;

revoke execute on function public.on_profile_origin_change() from public, anon, authenticated;

create trigger profiles_origin_change
  after update of is_demo, is_test on public.profiles
  for each row
  when (old.is_demo is distinct from new.is_demo or old.is_test is distinct from new.is_test)
  execute function public.on_profile_origin_change();

-- When an account is deleted, its collection goes first, while the profile
-- still exists, so every rating is removed from the right aggregates (the
-- cascade would otherwise delete the profile before its ratings).
create or replace function public.on_profile_delete_collection()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.user_fragrances where user_id = old.id;
  return old;
end;
$$;

revoke execute on function public.on_profile_delete_collection() from public, anon, authenticated;

create trigger profiles_delete_collection_first
  before delete on public.profiles
  for each row execute function public.on_profile_delete_collection();

-- -----------------------------------------------------------------------------
-- Rankings by period read user_fragrances directly: authentic accounts only.
-- (The all-time kinds read the aggregates, which are authentic already.)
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
    join public.profiles pr on pr.id = uf.user_id and not pr.is_demo and not pr.is_test
    where uf.rating is not null and uf.rated_at >= v_start;

    return query
    with period as (
      select uf.fragrance_id as fid, count(*)::integer as v, avg(uf.rating) as r
      from public.user_fragrances uf
      join public.profiles pr on pr.id = uf.user_id and not pr.is_demo and not pr.is_test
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

/**
 * Demo ratings ranked by their own (plain) mean, for sections the app labels
 * as demo. Never mixed with the community rankings above.
 */
create or replace function public.demo_top_rated(p_min_votes integer default 3, p_limit integer default 12)
returns table (fragrance_id uuid, votes integer, average numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.demo_rating_count, f.demo_rating_avg
  from public.fragrances f
  where f.demo_rating_count >= greatest(coalesce(p_min_votes, 3), 1)
  order by f.demo_rating_avg desc, f.demo_rating_count desc, f.id
  limit least(greatest(coalesce(p_limit, 12), 1), 50);
$$;

grant execute on function public.demo_top_rated(integer, integer) to anon, authenticated;

create index fragrances_demo_rating_idx on public.fragrances (demo_rating_avg desc, demo_rating_count desc)
  where demo_rating_count > 0;

/**
 * Profiles worth visiting on Discover: real accounts with public activity
 * first, then demo accounts (the app labels those). Public counts only.
 */
create or replace function public.discover_profiles(p_limit integer default 8)
returns table (
  id uuid, username text, display_name text, avatar_url text, bio text, is_demo boolean,
  reviews integer, lists integer, collection integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.username, p.display_name, p.avatar_url, p.bio, p.is_demo,
         (select count(*)::integer from public.reviews r where r.user_id = p.id),
         (select count(*)::integer from public.lists l where l.user_id = p.id and l.is_public),
         (select count(*)::integer from public.user_fragrances uf
          where uf.user_id = p.id and not uf.is_private and uf.status <> 'wishlist')
  from public.profiles p
  where not p.is_test
    and exists (select 1 from public.reviews r where r.user_id = p.id)
  order by p.is_demo,
           (select count(*) from public.reviews r where r.user_id = p.id)
           + 3 * (select count(*) from public.lists l where l.user_id = p.id and l.is_public) desc,
           p.id
  limit least(greatest(coalesce(p_limit, 8), 1), 24);
$$;

grant execute on function public.discover_profiles(integer) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Demo personas (taste of each demo account; generator input)
-- -----------------------------------------------------------------------------
create table public.demo_personas (
  profile_id       uuid primary key references public.profiles (id) on delete cascade,
  archetype        text not null check (char_length(archetype) between 1 and 60),
  segments         text[] not null default '{}',
  liked_brands     text[] not null default '{}',
  liked_accords    text[] not null default '{}',
  disliked_accords text[] not null default '{}',
  bias             numeric(3, 2) not null default 0 check (bias between -1 and 1),
  reach            numeric(4, 3) not null default 0.05 check (reach between 0 and 1),
  own_rate         numeric(3, 2) not null default 0.12 check (own_rate between 0 and 1),
  active_from      date not null default date '2026-09-01',
  active_to        date not null default date '2026-12-10',
  batch            text not null default 'v2',
  created_at       timestamptz not null default now(),
  constraint demo_personas_dates check (active_from <= active_to)
);

comment on table public.demo_personas is
  'Taste profile of each demo account, read by demo_fill_ratings(). Removed with the account.';

alter table public.demo_personas enable row level security;
create policy "Admins read demo personas" on public.demo_personas
  for select to authenticated using ((select public.is_admin()));
revoke all on public.demo_personas from anon, authenticated;
grant select on public.demo_personas to authenticated;
grant all on public.demo_personas to service_role;

/** Deterministic number in [0, 1) for a key (stable across runs). */
create or replace function public.demo_unit(k text)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select ('x' || substr(md5(k), 1, 8))::bit(32)::bigint / 4294967296.0;
$$;

-- -----------------------------------------------------------------------------
-- 5. Generator
--   Eligible fragrances: identity not doubtful (confidence <> 'low').
--   Pass 1: each persona rates fragrances with a probability that grows with
--           their affinity (house segment, favourite houses, liked accords)
--           and the fragrance's prominence.
--   Pass 2: every eligible fragrance gets at least p_min_per_fragrance demo
--           ratings, from the personas whose taste fits it best.
--   Score:  3.45 + persona bias + shared fragrance factor + affinity + noise,
--           rounded to 0.5 and clamped to 0.5–5, so houses and personas vary.
--   Some well-liked entries become owned/finished; the rest are "tested".
--   Only inserts missing (user, fragrance) pairs; returns how many.
--   A small sample of the new entries goes to the activity feed.
-- -----------------------------------------------------------------------------
create or replace function public.demo_fill_ratings(
  p_max_fragrances    integer default null,
  p_min_per_fragrance integer default 2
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
    where coalesce(f.confidence, 'medium') <> 'low'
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

revoke execute on function public.demo_fill_ratings(integer, integer) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. Internal panel
-- -----------------------------------------------------------------------------
create or replace function public.admin_demo_coverage()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not (select public.is_admin()) then
    raise exception 'admins only' using errcode = '42501';
  end if;

  with demo as (select id from public.profiles where is_demo),
  f as (
    select fr.id, b.segment::text as seg,
           coalesce(fr.confidence, 'medium') <> 'low' as eligible,
           (cardinality(coalesce(fr.accords, '{}')) > 0
             or exists (select 1 from public.fragrance_notes n where n.fragrance_id = fr.id)) as curated,
           fr.rating_count > 0 as authentic_rated,
           fr.demo_rating_count > 0 as demo_rated,
           exists (select 1 from public.reviews r where r.fragrance_id = fr.id) as reviewed,
           exists (select 1 from public.reviews r join demo d on d.id = r.user_id
                   where r.fragrance_id = fr.id) as demo_reviewed,
           exists (select 1 from public.list_fragrances lf join public.lists l on l.id = lf.list_id
                   where lf.fragrance_id = fr.id and l.is_public) as listed
    from public.fragrances fr join public.brands b on b.id = fr.brand_id
  )
  select jsonb_build_object(
    'fragrances',          (select count(*) from f),
    'eligible',            (select count(*) from f where eligible),
    'curated',             (select count(*) from f where curated),
    'authentic_rated',     (select count(*) from f where authentic_rated),
    'demo_rated',          (select count(*) from f where demo_rated),
    'reviewed',            (select count(*) from f where reviewed),
    'demo_reviewed',       (select count(*) from f where demo_reviewed),
    'listed',              (select count(*) from f where listed),
    'no_content',          (select count(*) from f where not (authentic_rated or demo_rated or reviewed or listed)),
    'eligible_unrated',    (select count(*) from f where eligible and not demo_rated),
    'curated_unreviewed',  (select count(*) from f where curated and not reviewed),
    'demo_profiles',       (select count(*) from demo),
    'demo_personas',       (select count(*) from public.demo_personas),
    'demo_ratings',        (select count(*) from public.user_fragrances uf join demo d on d.id = uf.user_id
                            where uf.rating is not null),
    'demo_reviews',        (select count(*) from public.reviews r join demo d on d.id = r.user_id),
    'demo_lists',          (select count(*) from public.lists l join demo d on d.id = l.user_id),
    'demo_comments',       (select count(*) from public.review_comments c join demo d on d.id = c.user_id),
    'demo_follows',        (select count(*) from public.follows fo join demo d on d.id = fo.follower_id),
    'authentic_profiles',  (select count(*) from public.profiles where not is_demo and not is_test),
    'test_profiles',       (select count(*) from public.profiles where is_test),
    'by_segment',          (select jsonb_object_agg(seg, jsonb_build_object(
                              'total', total, 'demo_rated', dr, 'reviewed', rv))
                            from (select seg, count(*) total,
                                         count(*) filter (where demo_rated) dr,
                                         count(*) filter (where reviewed) rv
                                  from f group by seg) s)
  ) into result;

  return result;
end;
$$;

revoke execute on function public.admin_demo_coverage() from public, anon;
grant execute on function public.admin_demo_coverage() to authenticated;

/** Panel button: one controlled batch of demo ratings for fragrances that need them. */
create or replace function public.admin_demo_fill_ratings(p_batch integer default 200)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if p_batch is null or p_batch < 1 or p_batch > 1000 then
    raise exception 'batch must be 1–1000' using errcode = '22023';
  end if;
  return public.demo_fill_ratings(p_batch, 2);
end;
$$;

revoke execute on function public.admin_demo_fill_ratings(integer) from public, anon;
grant execute on function public.admin_demo_fill_ratings(integer) to authenticated;

-- -----------------------------------------------------------------------------
-- Backfill: split existing ratings by origin.
-- -----------------------------------------------------------------------------
do $backfill$
begin
  perform public.recompute_fragrance_rating_stats(id) from public.fragrances;
end
$backfill$;
