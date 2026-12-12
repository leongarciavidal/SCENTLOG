-- =============================================================================
-- Social v2: a feed with scopes and kinds, reply notifications, and a taste
-- profile per user (also used by personal stats).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Feed: "following" (you and the people you follow) or "community"
--    (everyone except test accounts), optionally limited to some kinds.
--    Security invoker: activity_events RLS still hides private subjects.
--    The community scope leaves out likes and follows (noise there).
-- -----------------------------------------------------------------------------
create or replace function public.feed_events_v2(
  p_scope text default 'following',
  p_kinds public.activity_type[] default null,
  page_size integer default 30,
  before_id bigint default null
)
returns setof public.activity_events
language sql
stable
security invoker
set search_path = ''
as $$
  select e.*
  from public.activity_events e
  where (
      case when p_scope = 'community' then
        e.type in ('diary_entry', 'rating', 'review', 'diary_log', 'list', 'favorite')
        and not exists (select 1 from public.profiles p where p.id = e.actor_id and p.is_test)
      else
        e.actor_id = (select auth.uid())
        or e.actor_id in (select f.following_id from public.follows f
                          where f.follower_id = (select auth.uid()))
      end
    )
    and (p_kinds is null or e.type = any (p_kinds))
    and (before_id is null or e.id < before_id)
  order by e.id desc
  limit least(greatest(coalesce(page_size, 30), 1), 100);
$$;

revoke execute on function public.feed_events_v2(text, public.activity_type[], integer, bigint) from public, anon;
grant execute on function public.feed_events_v2(text, public.activity_type[], integer, bigint) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 2. Replies: comments by others on reviews (not yours) where you commented
--    before them. Your own review's comments are already notified as such.
-- -----------------------------------------------------------------------------
create or replace function public.notification_replies(p_limit integer default 30)
returns table (
  id uuid, created_at timestamptz, body text, review_id uuid,
  actor_username text, actor_display_name text, actor_avatar_url text, actor_is_demo boolean,
  review_author_username text, review_author_display_name text,
  fragrance_name text, brand_name text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with mine as (
    select c.review_id, min(c.created_at) as first_at
    from public.review_comments c
    where c.user_id = (select auth.uid())
    group by c.review_id
  )
  select c.id, c.created_at, c.body, c.review_id,
         a.username, a.display_name, a.avatar_url, a.is_demo,
         ra.username, ra.display_name,
         f.name, b.name
  from mine
  join public.review_comments c on c.review_id = mine.review_id and c.created_at > mine.first_at
  join public.reviews r on r.id = c.review_id
  join public.profiles a on a.id = c.user_id
  join public.profiles ra on ra.id = r.user_id
  join public.fragrances f on f.id = r.fragrance_id
  join public.brands b on b.id = f.brand_id
  where c.user_id <> (select auth.uid())
    and r.user_id <> (select auth.uid())
  order by c.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

revoke execute on function public.notification_replies(integer) from public, anon;
grant execute on function public.notification_replies(integer) to authenticated, service_role;

create index if not exists review_comments_user_review_idx
  on public.review_comments (user_id, review_id, created_at);

-- -----------------------------------------------------------------------------
-- 3. Taste profile: what a user's diary says about them. Visitors see public
--    entries only; the owner also sees their private ones. Counts only.
-- -----------------------------------------------------------------------------
create or replace function public.profile_taste(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with e as (
    select uf.*, f.family_id, f.brand_id, f.accords
    from public.user_fragrances uf
    join public.fragrances f on f.id = uf.fragrance_id
    where uf.user_id = p_user_id
      and (not uf.is_private or uf.user_id = (select auth.uid()))
  ),
  liked as (select * from e where status in ('owned', 'finished') or rating >= 4)
  select jsonb_build_object(
    'statuses', (select jsonb_build_object(
        'owned', count(*) filter (where status = 'owned'),
        'tested', count(*) filter (where status = 'tested'),
        'wishlist', count(*) filter (where status = 'wishlist'),
        'finished', count(*) filter (where status = 'finished')) from e),
    'rated', (select count(rating) from e),
    'rating_avg', (select round(avg(rating), 2) from e),
    'rating_dist', (select coalesce(jsonb_agg(n order by b), '[]') from (
        select g.b, count(e.rating) as n
        from generate_series(1, 10) g(b)
        left join e on e.rating * 2 = g.b
        group by g.b) d),
    'families', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('slug', fam.slug, 'name_en', fam.name_en, 'name_es', fam.name_es, 'count', count(*)) as x
        from liked join public.fragrance_families fam on fam.id = liked.family_id
        group by fam.id order by count(*) desc, fam.slug limit 6) s), '[]'),
    'notes', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('slug', n.slug, 'name_en', n.name_en, 'name_es', n.name_es, 'count', count(distinct liked.fragrance_id)) as x
        from liked join public.fragrance_notes fn on fn.fragrance_id = liked.fragrance_id
        join public.notes n on n.id = fn.note_id
        group by n.id order by count(distinct liked.fragrance_id) desc, n.slug limit 8) s), '[]'),
    'accords', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('slug', a, 'count', count(*)) as x
        from liked, unnest(liked.accords) a
        group by a order by count(*) desc, a limit 6) s), '[]'),
    'brands', coalesce((select jsonb_agg(x) from (
        select jsonb_build_object('slug', b.slug, 'name', b.name, 'count', count(*)) as x
        from e join public.brands b on b.id = e.brand_id
        where e.status in ('owned', 'finished', 'wishlist')
        group by b.id order by count(*) desc, b.name limit 6) s), '[]'),
    'segments', (select jsonb_build_object(
        'designer', count(*) filter (where b.segment = 'designer'),
        'niche', count(*) filter (where b.segment = 'niche'),
        'middle_eastern', count(*) filter (where b.segment = 'middle_eastern'),
        'mass', count(*) filter (where b.segment = 'mass'),
        'unknown', count(*) filter (where b.segment is null))
      from e join public.brands b on b.id = e.brand_id
      where e.status in ('owned', 'finished')),
    'last_active', (select max(updated_at) from e)
  );
$$;

revoke execute on function public.profile_taste(uuid) from public;
grant execute on function public.profile_taste(uuid) to anon, authenticated, service_role;
