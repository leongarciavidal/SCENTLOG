-- =============================================================================
-- Fragrance Journal: richer wear logs, private by default, and journal stats.
--
--   diary_logs (existing) gains:
--     worn_at        optional time of day
--     weather        optional, from a short controlled list
--     temperature_c  optional, as typed by the user (-40 … 55 °C)
--     feelings       optional, from a controlled list (max 6)
--   New logs are private unless the user chooses to share them. Existing
--   logs keep the visibility their owner gave them.
--
--   wear_journal_stats(user, today): counts for the journal page. Security
--   INVOKER: row level security decides which logs and collection entries
--   the viewer may count (the owner sees everything, others only public rows).
--
--   Also reserves the usernames of new top-level routes.
-- =============================================================================

alter table public.diary_logs
  add column worn_at time,
  add column weather text,
  add column temperature_c smallint,
  add column feelings text[] not null default '{}';

alter table public.diary_logs
  add constraint diary_logs_weather_valid check (
    weather is null or weather in
      ('sunny', 'cloudy', 'rainy', 'stormy', 'snowy', 'windy', 'foggy', 'humid')
  ),
  add constraint diary_logs_temperature_range check (
    temperature_c is null or temperature_c between -40 and 55
  ),
  add constraint diary_logs_feelings_valid check (
    cardinality(feelings) <= 6
    and feelings <@ array[
      'confident', 'relaxed', 'cozy', 'fresh', 'elegant', 'energized',
      'sensual', 'nostalgic', 'happy', 'focused', 'comforted', 'mysterious'
    ]::text[]
  );

alter table public.diary_logs alter column is_private set default true;

grant insert (worn_at, weather, temperature_c, feelings) on public.diary_logs to authenticated;
grant update (worn_at, weather, temperature_c, feelings) on public.diary_logs to authenticated;

-- Calendar and per-fragrance history of one user.
create index if not exists diary_logs_user_fragrance_idx
  on public.diary_logs (user_id, fragrance_id, worn_on desc);

-- -----------------------------------------------------------------------------
-- Stats
-- -----------------------------------------------------------------------------
create or replace function public.wear_journal_stats(p_user uuid, p_today date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with logs as (
    select d.fragrance_id, d.worn_on, d.occasion, d.weather, d.feelings, d.temperature_c
    from public.diary_logs d
    where d.user_id = p_user and d.worn_on <= p_today
  ),
  owned as (
    select uf.fragrance_id
    from public.user_fragrances uf
    where uf.user_id = p_user and uf.status = 'owned'
  ),
  last_worn as (
    select fragrance_id, max(worn_on) as last_day, count(*) as uses
    from logs group by fragrance_id
  )
  select jsonb_build_object(
    'total', (select count(*) from logs),
    'fragrances', (select count(distinct fragrance_id) from logs),
    'first_day', (select min(worn_on) from logs),
    'last_day', (select max(worn_on) from logs),
    'days_30', (select count(distinct worn_on) from logs where worn_on > p_today - 30),
    'uses_30', (select count(*) from logs where worn_on > p_today - 30),
    'top', coalesce((
      select jsonb_agg(jsonb_build_object('id', fragrance_id, 'uses', uses, 'last', last_day)
                       order by uses desc, last_day desc)
      from (select * from last_worn order by uses desc, last_day desc limit 8) t
    ), '[]'::jsonb),
    'monthly', coalesce((
      select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'uses', coalesce(u.uses, 0),
                                          'days', coalesce(u.days, 0)) order by m)
      from generate_series(date_trunc('month', p_today) - interval '11 months',
                           date_trunc('month', p_today), interval '1 month') m
      left join (
        select date_trunc('month', worn_on) as month, count(*) as uses, count(distinct worn_on) as days
        from logs group by 1
      ) u on u.month = m
    ), '[]'::jsonb),
    'weekly', coalesce((
      select jsonb_agg(jsonb_build_object('week', to_char(w, 'YYYY-MM-DD'), 'uses', coalesce(u.uses, 0))
                       order by w)
      from generate_series(date_trunc('week', p_today) - interval '11 weeks',
                           date_trunc('week', p_today), interval '1 week') w
      left join (
        select date_trunc('week', worn_on) as week, count(*) as uses from logs group by 1
      ) u on u.week = w
    ), '[]'::jsonb),
    'month_of_year', coalesce((
      select jsonb_agg(jsonb_build_object('m', m, 'uses', uses) order by m)
      from (select extract(month from worn_on)::int as m, count(*) as uses from logs group by 1) t
    ), '[]'::jsonb),
    'contexts', coalesce((
      select jsonb_agg(jsonb_build_object('key', occasion, 'uses', uses) order by uses desc)
      from (select occasion, count(*) as uses from logs where occasion is not null group by 1) t
    ), '[]'::jsonb),
    'weather', coalesce((
      select jsonb_agg(jsonb_build_object('key', weather, 'uses', uses) order by uses desc)
      from (select weather, count(*) as uses from logs where weather is not null group by 1) t
    ), '[]'::jsonb),
    'feelings', coalesce((
      select jsonb_agg(jsonb_build_object('key', feeling, 'uses', uses) order by uses desc)
      from (select unnest(feelings) as feeling, count(*) as uses from logs group by 1) t
    ), '[]'::jsonb),
    'temperature', (
      select case when count(temperature_c) = 0 then null else jsonb_build_object(
        'logs', count(temperature_c),
        'min', min(temperature_c), 'max', max(temperature_c),
        'avg', round(avg(temperature_c)::numeric, 1)) end
      from logs
    ),
    'owned', (select count(*) from owned),
    'owned_worn_90', (
      select count(distinct o.fragrance_id) from owned o
      join logs l on l.fragrance_id = o.fragrance_id and l.worn_on > p_today - 90
    ),
    'neglected', coalesce((
      select jsonb_agg(jsonb_build_object('id', fragrance_id, 'last', last_day, 'uses', uses)
                       order by last_day nulls first)
      from (
        select o.fragrance_id, lw.last_day, coalesce(lw.uses, 0) as uses
        from owned o left join last_worn lw on lw.fragrance_id = o.fragrance_id
        order by lw.last_day nulls first
        limit 6
      ) t
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.wear_journal_stats(uuid, date) from public, anon;
grant execute on function public.wear_journal_stats(uuid, date) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Reserved usernames: new top-level pages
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
    'wrapped', 'notifications', 'rankings', 'cookies',
    'compare', 'welcome', 'for-you', 'recommendations', 'achievements', 'badges',
    'scent-profile', 'calendar', 'cards'
  ]);
$$;
