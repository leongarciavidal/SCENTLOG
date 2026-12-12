-- SCENTLOG: content audit (READ ONLY — changes nothing).
-- Docs: docs/contenido-demo.md
--
--   local:       psql "$DB" -f supabase/demo/audit.sql
--   production:  npx supabase db query --remote -f supabase/demo/audit.sql
--
-- Every row is: section | metric | value | percent of the catalogue (if any).
-- "authentic" = written by accounts that are neither demo nor test.

with
  acct as (
    select p.id,
           case when p.is_demo then 'demo'
                when p.id in (select id from auth.users where email like '%@example.com'
                                                       or email like '%@test.scentlog.invalid')
                  then 'test'
                else 'authentic' end as kind
    from public.profiles p
  ),
  cat as (select count(*)::numeric as n from public.fragrances),
  rated as (
    select uf.fragrance_id, a.kind
    from public.user_fragrances uf join acct a on a.id = uf.user_id
    where uf.rating is not null
  ),
  reviewed as (
    select r.fragrance_id, a.kind from public.reviews r join acct a on a.id = r.user_id
  ),
  listed as (
    select lf.fragrance_id, a.kind
    from public.list_fragrances lf
    join public.lists l on l.id = lf.list_id
    join acct a on a.id = l.user_id
    where l.is_public
  ),
  rows as (
    select 'catalogue' s, 'fragrances' m, (select n from cat) v, null::numeric pct
    union all select 'catalogue', 'brands', (select count(*) from public.brands), null
    union all select 'catalogue', 'fragrances with notes',
      (select count(distinct fragrance_id) from public.fragrance_notes),
      (select count(distinct fragrance_id) from public.fragrance_notes) / (select n from cat)
    union all select 'catalogue', 'fragrances with verified official source',
      (select count(*) from public.fragrances where source_status = 'verified'),
      (select count(*) from public.fragrances where source_status = 'verified') / (select n from cat)

    union all select 'accounts', 'profiles ' || kind, count(*), null from acct group by kind
    union all select 'accounts', 'profiles with a collection ' || a.kind,
      count(distinct uf.user_id), null
      from public.user_fragrances uf join acct a on a.id = uf.user_id
      where uf.status <> 'tested' or uf.rating is null group by a.kind

    union all select 'ratings', 'ratings ' || kind, count(*), null from rated group by kind
    union all select 'ratings', 'fragrances with >=1 rating (any)',
      count(distinct fragrance_id), count(distinct fragrance_id) / (select n from cat) from rated
    union all select 'ratings', 'fragrances with >=1 rating ' || kind,
      count(distinct fragrance_id), count(distinct fragrance_id) / (select n from cat)
      from rated group by kind
    union all select 'ratings', 'fragrances with a stored average (rating_avg)',
      (select count(*) from public.fragrances where rating_avg is not null),
      (select count(*) from public.fragrances where rating_avg is not null) / (select n from cat)

    union all select 'reviews', 'reviews ' || kind, count(*), null from reviewed group by kind
    union all select 'reviews', 'fragrances with >=1 review (any)',
      count(distinct fragrance_id), count(distinct fragrance_id) / (select n from cat) from reviewed
    union all select 'reviews', 'fragrances with >=1 review ' || kind,
      count(distinct fragrance_id), count(distinct fragrance_id) / (select n from cat)
      from reviewed group by kind

    union all select 'lists', 'lists ' || a.kind || case when l.is_public then ' public' else ' private' end,
      count(*), null from public.lists l join acct a on a.id = l.user_id group by a.kind, l.is_public
    union all select 'lists', 'fragrances in >=1 public list',
      count(distinct fragrance_id), count(distinct fragrance_id) / (select n from cat) from listed

    union all select 'social', 'follows', (select count(*) from public.follows), null
    union all select 'social', 'review likes', (select count(*) from public.review_likes), null
    union all select 'social', 'list likes', (select count(*) from public.list_likes), null
    union all select 'social', 'review comments', (select count(*) from public.review_comments), null
    union all select 'social', 'fragrance likes', (select count(*) from public.fragrance_likes), null
    union all select 'social', 'diary (wear) logs', (select count(*) from public.diary_logs), null
    union all select 'social', 'activity events', (select count(*) from public.activity_events), null
    union all select 'social', 'activity events last 30 days',
      (select count(*) from public.activity_events where created_at > now() - interval '30 days'), null
    union all select 'social', 'layerings', (select count(*) from public.layerings), null

    union all select 'activity', 'fragrances with no rating, review, list or collection entry',
      (select count(*) from public.fragrances f
        where not exists (select 1 from public.user_fragrances uf where uf.fragrance_id = f.id)
          and not exists (select 1 from public.reviews r where r.fragrance_id = f.id)
          and not exists (select 1 from public.list_fragrances lf where lf.fragrance_id = f.id)),
      (select count(*) from public.fragrances f
        where not exists (select 1 from public.user_fragrances uf where uf.fragrance_id = f.id)
          and not exists (select 1 from public.reviews r where r.fragrance_id = f.id)
          and not exists (select 1 from public.list_fragrances lf where lf.fragrance_id = f.id))
        / (select n from cat)
  )
select s as section, m as metric, v::bigint as value,
       case when pct is not null then round(pct * 100, 1) || '%' end as pct
from rows
order by s, m;
