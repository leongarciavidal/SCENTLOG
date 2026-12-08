-- =============================================================================
-- SCENTLOG — Layering creator
-- -----------------------------------------------------------------------------
-- A layering combines 2–5 fragrances with a share (percentage) each, a name,
-- a description and application notes. Owners may keep it private or share it;
-- public layerings can be liked and saved by other members.
--
--   layerings        the combination itself (owner, texts, visibility, counters)
--   layering_items   its fragrances, ordered, with percentages summing to 100
--   layering_likes   public appreciation (visible with the layering)
--   layering_saves   private bookmarks (visible only to the member who saved)
--
-- Items are written only through save_layering(), which validates the whole
-- composition and replaces it atomically. Counters are kept by triggers.
-- =============================================================================

create table public.layerings (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles (id) on delete cascade,
  title        text not null,
  description  text,
  application  text,
  is_public    boolean not null default true,
  item_count   integer not null default 0,
  like_count   integer not null default 0,
  save_count   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint layerings_title_length check (char_length(btrim(title)) between 1 and 80),
  constraint layerings_description_length
    check (description is null or char_length(description) <= 1000),
  constraint layerings_application_length
    check (application is null or char_length(application) <= 500)
);

create index layerings_user_idx on public.layerings (user_id, created_at desc);
create index layerings_public_recent_idx on public.layerings (created_at desc) where is_public;
create index layerings_public_popular_idx on public.layerings (like_count desc, created_at desc)
  where is_public;

create trigger layerings_set_updated_at
  before update on public.layerings
  for each row execute function public.set_updated_at();

create table public.layering_items (
  layering_id   uuid not null references public.layerings (id) on delete cascade,
  fragrance_id  uuid not null references public.fragrances (id) on delete cascade,
  position      smallint not null,
  percentage    smallint not null,
  primary key (layering_id, fragrance_id),
  constraint layering_items_position_unique unique (layering_id, position)
    deferrable initially deferred,
  constraint layering_items_position_range check (position between 0 and 4),
  constraint layering_items_percentage_range check (percentage between 1 and 99)
);

create index layering_items_fragrance_idx on public.layering_items (fragrance_id);

create table public.layering_likes (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  layering_id  uuid not null references public.layerings (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (user_id, layering_id)
);

create index layering_likes_layering_idx on public.layering_likes (layering_id);
create index layering_likes_user_recent_idx on public.layering_likes (user_id, created_at desc);

create table public.layering_saves (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  layering_id  uuid not null references public.layerings (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (user_id, layering_id)
);

create index layering_saves_layering_idx on public.layering_saves (layering_id);
create index layering_saves_user_recent_idx on public.layering_saves (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Counters
-- -----------------------------------------------------------------------------
create or replace function public.on_layering_item_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid := coalesce(new.layering_id, old.layering_id);
begin
  update public.layerings
  set item_count = (select count(*) from public.layering_items where layering_id = target)
  where id = target;
  return coalesce(new, old);
end;
$$;

create trigger layering_items_after_change
  after insert or delete on public.layering_items
  for each row execute function public.on_layering_item_change();

create or replace function public.on_layering_like_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid := coalesce(new.layering_id, old.layering_id);
begin
  update public.layerings
  set like_count = (select count(*) from public.layering_likes where layering_id = target)
  where id = target;
  return coalesce(new, old);
end;
$$;

create trigger layering_likes_after_change
  after insert or delete on public.layering_likes
  for each row execute function public.on_layering_like_change();

create or replace function public.on_layering_save_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid := coalesce(new.layering_id, old.layering_id);
begin
  update public.layerings
  set save_count = (select count(*) from public.layering_saves where layering_id = target)
  where id = target;
  return coalesce(new, old);
end;
$$;

create trigger layering_saves_after_change
  after insert or delete on public.layering_saves
  for each row execute function public.on_layering_save_change();

revoke execute on function
  public.on_layering_item_change(),
  public.on_layering_like_change(),
  public.on_layering_save_change()
from public, anon, authenticated;

-- Abuse limits (same helper as reviews, lists and likes).
create trigger rate_limit_layerings before insert on public.layerings
  for each row execute function public.enforce_rate_limit('20', '1 hour', 'user_id');
create trigger rate_limit_layering_likes before insert on public.layering_likes
  for each row execute function public.enforce_rate_limit('300', '1 hour', 'user_id');
create trigger rate_limit_layering_saves before insert on public.layering_saves
  for each row execute function public.enforce_rate_limit('300', '1 hour', 'user_id');

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.layerings      enable row level security;
alter table public.layering_items enable row level security;
alter table public.layering_likes enable row level security;
alter table public.layering_saves enable row level security;

create policy "Public layerings are visible; private ones only to owner" on public.layerings
  for select to anon, authenticated
  using (is_public or user_id = (select auth.uid()));
create policy "Users create their own layerings" on public.layerings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Users edit their own layerings" on public.layerings
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Users delete their own layerings" on public.layerings
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "Admins delete any layering" on public.layerings
  for delete to authenticated using ((select public.is_admin()));

create policy "Layering items follow layering visibility" on public.layering_items
  for select to anon, authenticated
  using (exists (
    select 1 from public.layerings l
    where l.id = layering_id and (l.is_public or l.user_id = (select auth.uid()))
  ));
create policy "Owners add layering items" on public.layering_items
  for insert to authenticated
  with check (exists (
    select 1 from public.layerings l where l.id = layering_id and l.user_id = (select auth.uid())
  ));
create policy "Owners remove layering items" on public.layering_items
  for delete to authenticated
  using (exists (
    select 1 from public.layerings l where l.id = layering_id and l.user_id = (select auth.uid())
  ));

create policy "Layering likes follow layering visibility" on public.layering_likes
  for select to anon, authenticated
  using (exists (
    select 1 from public.layerings l
    where l.id = layering_id and (l.is_public or l.user_id = (select auth.uid()))
  ));
create policy "Users like public layerings as themselves" on public.layering_likes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.layerings l where l.id = layering_id and l.is_public)
  );
create policy "Users remove their own layering likes" on public.layering_likes
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Members see only their own saved layerings" on public.layering_saves
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Users save public layerings as themselves" on public.layering_saves
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.layerings l where l.id = layering_id and l.is_public)
  );
create policy "Users remove their own saved layerings" on public.layering_saves
  for delete to authenticated using (user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Privileges (explicit, column-restricted where counters must stay protected)
-- -----------------------------------------------------------------------------
revoke all on public.layerings, public.layering_items, public.layering_likes,
  public.layering_saves from anon, authenticated;

grant select on public.layerings, public.layering_items, public.layering_likes
  to anon, authenticated;
grant select on public.layering_saves to authenticated;

grant insert (user_id, title, description, application, is_public)
  on public.layerings to authenticated;
grant update (title, description, application, is_public) on public.layerings to authenticated;
grant delete on public.layerings to authenticated;

grant insert (layering_id, fragrance_id, position, percentage)
  on public.layering_items to authenticated;
grant delete on public.layering_items to authenticated;

grant insert (user_id, layering_id), delete on public.layering_likes to authenticated;
grant insert (user_id, layering_id), delete on public.layering_saves to authenticated;

grant all on public.layerings, public.layering_items, public.layering_likes,
  public.layering_saves to service_role;

-- -----------------------------------------------------------------------------
-- save_layering(): creates (p_id null) or replaces a layering in one step.
-- Runs as the caller, so RLS decides ownership. Validates the composition:
-- 2–5 distinct catalogue fragrances whose percentages (1–99) add up to 100.
-- -----------------------------------------------------------------------------
create or replace function public.save_layering(
  p_id uuid,
  p_title text,
  p_description text,
  p_application text,
  p_is_public boolean,
  p_fragrance_ids uuid[],
  p_percentages smallint[]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  given int := coalesce(array_length(p_fragrance_ids, 1), 0);
  target uuid := p_id;
begin
  if uid is null then
    raise exception 'sign in required' using errcode = '42501';
  end if;

  if given < 2 or given > 5 then
    raise exception 'a layering needs between 2 and 5 fragrances' using errcode = '22023';
  end if;
  if coalesce(array_length(p_percentages, 1), 0) <> given then
    raise exception 'every fragrance needs a percentage' using errcode = '22023';
  end if;
  if (select count(distinct x) from unnest(p_fragrance_ids) as x) <> given then
    raise exception 'a fragrance can only appear once' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_percentages) as x where x is null or x < 1 or x > 99)
     or (select sum(x) from unnest(p_percentages) as x) <> 100 then
    raise exception 'percentages must be 1–99 and add up to 100' using errcode = '22023';
  end if;
  if (select count(*) from public.fragrances f where f.id = any (p_fragrance_ids)) <> given then
    raise exception 'unknown fragrance' using errcode = '22023';
  end if;

  if target is null then
    insert into public.layerings (user_id, title, description, application, is_public)
    values (
      uid,
      btrim(p_title),
      nullif(btrim(p_description), ''),
      nullif(btrim(p_application), ''),
      coalesce(p_is_public, true)
    )
    returning id into target;
  else
    update public.layerings
    set title       = btrim(p_title),
        description = nullif(btrim(p_description), ''),
        application = nullif(btrim(p_application), ''),
        is_public   = coalesce(p_is_public, true)
    where id = target and user_id = uid;
    if not found then
      raise exception 'layering not found' using errcode = '42501';
    end if;
    delete from public.layering_items where layering_id = target;
  end if;

  insert into public.layering_items (layering_id, fragrance_id, position, percentage)
  select target, item.fragrance_id, (item.ord - 1)::smallint, p_percentages[item.ord]
  from unnest(p_fragrance_ids) with ordinality as item (fragrance_id, ord);

  return target;
end;
$$;

revoke execute on function
  public.save_layering(uuid, text, text, text, boolean, uuid[], smallint[])
from public, anon;
grant execute on function
  public.save_layering(uuid, text, text, text, boolean, uuid[], smallint[])
to authenticated;

-- -----------------------------------------------------------------------------
-- "layering" can no longer be a username (it is a route).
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
    'journal', 'news', 'layering', 'layerings'
  ]);
$$;
