-- =============================================================================
-- Profile evolution (Letterboxd-style profiles)
-- -----------------------------------------------------------------------------
--   profiles         + location (optional, shown only when filled in)
--   diary_logs       NEW: wear/try log ("diary"), separate from the collection
--                    (user_fragrances). Optional rating, note, occasion, tags.
--   fragrance_likes  NEW: heart a fragrance (Likes tab)
--   activity_events  + new event types: diary_log, fragrance_like,
--                    review_like, list_like, favorite
-- Every user can only write their own rows (RLS + column grants); private
-- diary logs are visible to their owner only, as with private entries.
-- =============================================================================

-- Profiles ---------------------------------------------------------------------
alter table public.profiles
  add column location text,
  add constraint profiles_location_length
    check (location is null or char_length(location) between 1 and 60);

grant update (location) on public.profiles to authenticated;

-- Activity types ------------------------------------------------------------------
alter type public.activity_type add value if not exists 'diary_log';
alter type public.activity_type add value if not exists 'fragrance_like';
alter type public.activity_type add value if not exists 'review_like';
alter type public.activity_type add value if not exists 'list_like';
alter type public.activity_type add value if not exists 'favorite';

-- Tags: lower-case words joined by hyphens, letters in any language ----------------
create or replace function public.tags_are_valid(tags text[])
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select cardinality(tags) <= 10
    and coalesce(bool_and(t ~ '^[[:lower:][:digit:]]+(-[[:lower:][:digit:]]+)*$'
                          and char_length(t) <= 30), true)
  from unnest(tags) as t;
$$;

-- Diary logs ----------------------------------------------------------------------
create table public.diary_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  fragrance_id  uuid not null references public.fragrances (id) on delete cascade,
  worn_on       date not null default current_date,
  rating        numeric(2, 1),
  note          text,
  occasion      text,
  tags          text[] not null default '{}',
  is_private    boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  constraint diary_logs_rating_range
    check (rating is null or (rating between 0 and 5 and rating * 2 = trunc(rating * 2))),
  constraint diary_logs_note_length check (note is null or char_length(note) <= 2000),
  constraint diary_logs_occasion_valid
    check (occasion is null or occasion in
      ('daily', 'work', 'evening', 'date', 'special', 'sport', 'travel', 'home')),
  constraint diary_logs_tags_valid check (public.tags_are_valid(tags)),
  constraint diary_logs_worn_on_range
    check (worn_on between date '1900-01-01' and current_date + 1)
);

create index diary_logs_user_recent_idx on public.diary_logs (user_id, worn_on desc, created_at desc);
create index diary_logs_fragrance_idx on public.diary_logs (fragrance_id);
create index diary_logs_tags_idx on public.diary_logs using gin (tags);
create index diary_logs_user_created_idx on public.diary_logs (user_id, created_at desc);

create trigger diary_logs_set_updated_at
  before update on public.diary_logs
  for each row execute function public.set_updated_at();

create trigger rate_limit_diary_logs before insert on public.diary_logs
  for each row execute function public.enforce_rate_limit('200', '1 hour', 'user_id');

alter table public.diary_logs enable row level security;

create policy "Diary logs are public unless private" on public.diary_logs
  for select to anon, authenticated
  using (not is_private or user_id = (select auth.uid()));
create policy "Users add their own diary logs" on public.diary_logs
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users update their own diary logs" on public.diary_logs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users delete their own diary logs" on public.diary_logs
  for delete to authenticated using (user_id = (select auth.uid()));

grant select on public.diary_logs to anon, authenticated;
grant insert (user_id, fragrance_id, worn_on, rating, note, occasion, tags, is_private)
  on public.diary_logs to authenticated;
grant update (worn_on, rating, note, occasion, tags, is_private)
  on public.diary_logs to authenticated;
grant delete on public.diary_logs to authenticated;
grant all on public.diary_logs to service_role;

-- Fragrance likes -----------------------------------------------------------------
create table public.fragrance_likes (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  fragrance_id  uuid not null references public.fragrances (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (user_id, fragrance_id)
);

create index fragrance_likes_fragrance_idx on public.fragrance_likes (fragrance_id);
create index fragrance_likes_user_recent_idx on public.fragrance_likes (user_id, created_at desc);

create trigger rate_limit_fragrance_likes before insert on public.fragrance_likes
  for each row execute function public.enforce_rate_limit('300', '1 hour', 'user_id');

alter table public.fragrance_likes enable row level security;

create policy "Fragrance likes are public" on public.fragrance_likes
  for select to anon, authenticated using (true);
create policy "Users like fragrances as themselves" on public.fragrance_likes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users remove their own fragrance likes" on public.fragrance_likes
  for delete to authenticated using (user_id = (select auth.uid()));

grant select on public.fragrance_likes to anon, authenticated;
grant insert (user_id, fragrance_id), delete on public.fragrance_likes to authenticated;
grant all on public.fragrance_likes to service_role;

-- Activity: new subject + visibility ------------------------------------------------
alter table public.activity_events
  add column diary_log_id uuid references public.diary_logs (id) on delete cascade;
create index activity_events_diary_log_idx on public.activity_events (diary_log_id);

drop policy "Activity is public when its subject is public" on public.activity_events;
create policy "Activity is public when its subject is public" on public.activity_events
  for select to anon, authenticated
  using (
    (user_fragrance_id is null or exists (
      select 1 from public.user_fragrances uf
      where uf.id = user_fragrance_id
        and (not uf.is_private or uf.user_id = (select auth.uid()))
    ))
    and (list_id is null or exists (
      select 1 from public.lists l
      where l.id = list_id and (l.is_public or l.user_id = (select auth.uid()))
    ))
    and (diary_log_id is null or exists (
      select 1 from public.diary_logs d
      where d.id = diary_log_id and (not d.is_private or d.user_id = (select auth.uid()))
    ))
  );

-- Activity triggers -------------------------------------------------------------------
create or replace function public.on_diary_log_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and not new.is_private then
    insert into public.activity_events (actor_id, type, fragrance_id, diary_log_id)
    values (new.user_id, 'diary_log', new.fragrance_id, new.id);
  elsif tg_op = 'UPDATE' and new.is_private and not old.is_private then
    delete from public.activity_events where diary_log_id = new.id;
  elsif tg_op = 'UPDATE' and old.is_private and not new.is_private then
    insert into public.activity_events (actor_id, type, fragrance_id, diary_log_id)
    values (new.user_id, 'diary_log', new.fragrance_id, new.id);
  end if;
  return new;
end;
$$;

create trigger diary_logs_after_change
  after insert or update of is_private on public.diary_logs
  for each row execute function public.on_diary_log_change();

create or replace function public.on_fragrance_like_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_events (actor_id, type, fragrance_id)
    values (new.user_id, 'fragrance_like', new.fragrance_id);
    return new;
  end if;
  delete from public.activity_events
  where type = 'fragrance_like' and actor_id = old.user_id and fragrance_id = old.fragrance_id;
  return old;
end;
$$;

create trigger fragrance_likes_after_change
  after insert or delete on public.fragrance_likes
  for each row execute function public.on_fragrance_like_change();

create or replace function public.on_review_like_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_events (actor_id, type, review_id, fragrance_id, target_user_id)
    select new.user_id, 'review_like', r.id, r.fragrance_id, r.user_id
    from public.reviews r where r.id = new.review_id;
    return new;
  end if;
  delete from public.activity_events
  where type = 'review_like' and actor_id = old.user_id and review_id = old.review_id;
  return old;
end;
$$;

create trigger review_likes_activity
  after insert or delete on public.review_likes
  for each row execute function public.on_review_like_activity();

create or replace function public.on_list_like_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_events (actor_id, type, list_id, target_user_id)
    select new.user_id, 'list_like', l.id, l.user_id
    from public.lists l where l.id = new.list_id;
    return new;
  end if;
  delete from public.activity_events
  where type = 'list_like' and actor_id = old.user_id and list_id = old.list_id;
  return old;
end;
$$;

create trigger list_likes_activity
  after insert or delete on public.list_likes
  for each row execute function public.on_list_like_activity();

-- Favourites are saved by replacing all four rows, so only a fragrance that
-- has never been announced as a favourite creates an event.
create or replace function public.on_favorite_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.activity_events
    where type = 'favorite' and actor_id = new.user_id and fragrance_id = new.fragrance_id
  ) then
    insert into public.activity_events (actor_id, type, fragrance_id)
    values (new.user_id, 'favorite', new.fragrance_id);
  end if;
  return new;
end;
$$;

create trigger profile_favorites_activity
  after insert on public.profile_favorites
  for each row execute function public.on_favorite_insert();

revoke execute on function
  public.on_diary_log_change(), public.on_fragrance_like_change(),
  public.on_review_like_activity(), public.on_list_like_activity(), public.on_favorite_insert()
  from public, anon, authenticated;

-- Per-user activity (profile Activity tab). RLS on activity_events applies.
create index activity_events_actor_type_idx on public.activity_events (actor_id, type, id desc);
