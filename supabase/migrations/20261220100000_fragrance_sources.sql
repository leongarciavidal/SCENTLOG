-- =============================================================================
-- Official sources ("Fuente") for every fragrance
-- -----------------------------------------------------------------------------
-- Extends the provenance columns added in 20261202100000 (source_url,
-- verified_on) instead of creating a parallel table:
--
--   source_status       verified | pending | not_found   (NULL = not researched yet)
--                       verified  = the page was read and it is this exact fragrance
--                       pending   = looks right but could not be confirmed
--                       not_found = no valid official page was found
--   source_kind         official_product     brand page of this exact fragrance
--                       official_catalog     brand page listing it (collection)
--                       authorized_retailer  brand's official division / distributor
--                       third_party          not official (kept for history, never shown)
--   source_domain       host of source_url, derived
--   source_checked_at   last time the link was checked (script or admin)
--   source_http_status  HTTP status of that check (final URL after redirects)
--   source_candidate_url a better link found for an already verified source:
--                       it waits here for review instead of replacing it
--   source_note         short reason (why pending / not found / last error)
--
-- verified_on keeps meaning "date the content was verified".
-- Nothing is deleted. Only admins can change these columns (RPC below).
-- =============================================================================

alter table public.fragrances
  add column source_status text,
  add column source_kind text,
  add column source_domain text
    generated always as (lower(substring(source_url from '^https://(?:www\.)?([^/:?#]+)'))) stored,
  add column source_checked_at timestamptz,
  add column source_http_status smallint,
  add column source_candidate_url text,
  add column source_note text,

  add constraint fragrances_source_status_valid
    check (source_status is null or source_status in ('verified', 'pending', 'not_found')),
  add constraint fragrances_source_kind_valid
    check (source_kind is null
           or source_kind in ('official_product', 'official_catalog', 'authorized_retailer', 'third_party')),
  -- A verified source always has a URL and is never a third-party page.
  add constraint fragrances_source_verified_has_url
    check (source_status is distinct from 'verified'
           or (source_url is not null and source_kind in ('official_product', 'official_catalog', 'authorized_retailer'))),
  add constraint fragrances_source_candidate_format
    check (source_candidate_url is null or source_candidate_url ~ '^https://'),
  add constraint fragrances_source_note_length
    check (source_note is null or char_length(source_note) <= 300),
  add constraint fragrances_source_http_status_range
    check (source_http_status is null or source_http_status between 0 and 999);

create index fragrances_source_status_idx on public.fragrances (source_status);
create index fragrances_source_domain_idx on public.fragrances (source_domain);

-- -----------------------------------------------------------------------------
-- Guard: catalogue imports (scripts/catalog/build.mjs upserts) know nothing about
-- source review. When such a write changes source_url without touching
-- source_checked_at:
--   * a verified source is kept as it is (never overwritten without review);
--   * any other source is marked as not researched, so it gets checked again.
-- Source-aware writers (the sources migrations, the admin RPC) always set
-- source_checked_at, which lets their change through.
-- -----------------------------------------------------------------------------
create or replace function public.fragrances_guard_source()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.source_url is distinct from old.source_url
     and new.source_checked_at is not distinct from old.source_checked_at then
    if old.source_status = 'verified' then
      new.source_url := old.source_url;
      new.verified_on := old.verified_on;
    else
      new.source_status := null;
      new.source_kind := null;
      new.source_http_status := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger fragrances_guard_source
  before update on public.fragrances
  for each row
  execute function public.fragrances_guard_source();

-- -----------------------------------------------------------------------------
-- Admin RPC: correct a source by hand, record a link check, accept a candidate
-- or queue a fragrance to be researched again.
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_fragrance_source(
  p_fragrance_id uuid,
  p_action text,                 -- 'set' | 'check' | 'accept_candidate' | 'dismiss_candidate' | 'retry'
  p_url text default null,
  p_status text default null,
  p_kind text default null,
  p_note text default null,
  p_http_status smallint default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_action = 'set' then
    if p_url is not null and p_url !~ '^https://[^\s]+$' then
      raise exception 'invalid url' using errcode = '22023';
    end if;
    update public.fragrances set
      source_url = p_url,
      source_status = case when p_url is null then 'not_found' else coalesce(p_status, 'verified') end,
      source_kind = case when p_url is null then null else coalesce(p_kind, 'official_product') end,
      verified_on = case
        when p_url is not null and coalesce(p_status, 'verified') = 'verified' then current_date
        else verified_on end,
      data_source = case when p_url is not null and coalesce(p_status, 'verified') = 'verified'
        then 'verified' else data_source end,
      source_note = left(p_note, 300),
      source_http_status = p_http_status,
      source_checked_at = clock_timestamp()
    where id = p_fragrance_id;

  elsif p_action = 'check' then
    update public.fragrances set
      source_http_status = p_http_status,
      source_note = left(p_note, 300),
      source_checked_at = clock_timestamp()
    where id = p_fragrance_id;

  elsif p_action = 'accept_candidate' then
    update public.fragrances set
      source_url = source_candidate_url,
      source_candidate_url = null,
      source_status = 'verified',
      source_kind = coalesce(p_kind, 'official_product'),
      verified_on = current_date,
      data_source = 'verified',
      source_note = left(p_note, 300),
      source_checked_at = clock_timestamp()
    where id = p_fragrance_id and source_candidate_url is not null;

  elsif p_action = 'dismiss_candidate' then
    update public.fragrances set
      source_candidate_url = null,
      source_checked_at = clock_timestamp()
    where id = p_fragrance_id;

  elsif p_action = 'retry' then
    -- Back to the research queue; a verified link stays until a new one is reviewed.
    update public.fragrances set
      source_status = case when source_status = 'verified' then 'verified' else null end,
      source_note = 'queued for research',
      source_checked_at = clock_timestamp()
    where id = p_fragrance_id;

  else
    raise exception 'unknown action' using errcode = '22023';
  end if;
end;
$$;

revoke execute on function public.admin_set_fragrance_source(uuid, text, text, text, text, text, smallint) from public, anon;
grant execute on function public.admin_set_fragrance_source(uuid, text, text, text, text, text, smallint) to authenticated;
