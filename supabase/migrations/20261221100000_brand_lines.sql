-- =============================================================================
-- House collections ("brand lines") and private / exclusive lines
-- -----------------------------------------------------------------------------
-- A house can sell several collections: Dior has its mainstream fragrances and
-- La Collection Privée Christian Dior; Tom Ford has Signature and Private Blend;
-- Maison Margiela has Replica. A line belongs to one brand and has a tier:
--
--   main     the house's regular collection (Replica, Signature…)
--   private  private / exclusive / haute line, sold apart and priced as luxury
--            (Collection Privée Christian Dior, Private Blend, Armani Privé,
--            Les Exclusifs de Chanel, Hermessence…)
--
-- The catalogue filter "Luxury / private lines" lists fragrances of private
-- lines; "Designer" leaves them out, so a house's private line is never mixed
-- with its mainstream perfumery. Nothing existing is changed or deleted:
-- fragrances simply have no line until the catalogue assigns one.
-- =============================================================================

create table public.brand_lines (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete cascade,
  slug text not null unique,
  name text not null,
  tier text not null default 'main',
  created_at timestamptz not null default now(),
  constraint brand_lines_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint brand_lines_name_length check (char_length(name) between 1 and 120),
  constraint brand_lines_tier_valid check (tier in ('main', 'private'))
);

create index brand_lines_brand_idx on public.brand_lines (brand_id);
create index brand_lines_tier_idx on public.brand_lines (tier);

alter table public.fragrances
  add column brand_line_id uuid references public.brand_lines (id) on delete set null;

create index fragrances_brand_line_idx on public.fragrances (brand_line_id);

-- A fragrance's line must belong to the fragrance's own house.
create or replace function public.fragrances_check_brand_line()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.brand_line_id is not null and not exists (
    select 1 from public.brand_lines l
    where l.id = new.brand_line_id and l.brand_id = new.brand_id
  ) then
    raise exception 'brand line belongs to another house' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger fragrances_check_brand_line
  before insert or update of brand_line_id, brand_id on public.fragrances
  for each row
  execute function public.fragrances_check_brand_line();

-- Public catalogue data: readable by everyone, written only by migrations.
alter table public.brand_lines enable row level security;

create policy "brand lines are public"
  on public.brand_lines for select
  to anon, authenticated
  using (true);

grant select on public.brand_lines to anon, authenticated;
