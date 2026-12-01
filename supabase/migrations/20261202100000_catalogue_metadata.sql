-- =============================================================================
-- Catalogue metadata and collection details
-- -----------------------------------------------------------------------------
-- Extends the existing tables (no new parallel tables):
--   brands           + segment (designer / niche / middle_eastern / mass)
--   fragrances       + gender, accords, available sizes, discontinued flag,
--                      provenance (source, URL, date checked, confidence)
--   user_fragrances  + quantity and bottle sizes owned
-- Unknown facts stay NULL / empty: nothing is filled in by default.
-- =============================================================================

-- Brands -----------------------------------------------------------------------
alter table public.brands
  add column segment text,
  add constraint brands_segment_valid
    check (segment is null or segment in ('designer', 'niche', 'middle_eastern', 'mass'));

create index brands_segment_idx on public.brands (segment);

-- Fragrances ---------------------------------------------------------------------
alter table public.fragrances
  -- Commercial gender as marketed by the brand (NULL = not stated / unknown).
  add column gender text,
  -- Main accords, from a controlled vocabulary (see messages: Accords.*).
  add column accords text[] not null default '{}',
  -- Bottle sizes the brand sells, in millilitres (empty = unknown).
  add column sizes_ml smallint[] not null default '{}',
  -- NULL = unknown, true = discontinued, false = known to be on sale.
  add column discontinued boolean,
  -- Provenance of the catalogue record.
  add column data_source text,
  add column source_url text,
  add column verified_on date,
  add column confidence text,

  add constraint fragrances_gender_valid
    check (gender is null or gender in ('masculine', 'feminine', 'unisex')),
  add constraint fragrances_accords_valid
    check (accords <@ array[
      'amber', 'animalic', 'aquatic', 'aromatic', 'balsamic', 'citrus', 'coconut',
      'coffee', 'earthy', 'floral', 'fresh', 'fresh-spicy', 'fruity', 'gourmand',
      'green', 'honey', 'iris', 'lavender', 'leather', 'marine', 'musky', 'oud',
      'powdery', 'rose', 'smoky', 'sweet', 'tobacco', 'tropical', 'vanilla',
      'warm-spicy', 'white-floral', 'woody'
    ]::text[]),
  add constraint fragrances_accords_count check (cardinality(accords) <= 8),
  add constraint fragrances_sizes_valid
    check (cardinality(sizes_ml) <= 12 and 0 < all (sizes_ml) and 2000 >= all (sizes_ml)),
  add constraint fragrances_confidence_valid
    check (confidence is null or confidence in ('high', 'medium', 'low')),
  add constraint fragrances_source_url_format
    check (source_url is null or source_url ~ '^https://');

create index fragrances_accords_idx on public.fragrances using gin (accords);
create index fragrances_gender_idx on public.fragrances (gender);

-- Search text now also covers the concentration ("y edp", "eau de parfum") and
-- the slug, whose prefix carries common short names ("ysl", "mfk", "pdm").
create or replace function public.fragrances_set_search_text()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_text := public.normalize_search(
    new.name || ' ' ||
    coalesce((select b.name from public.brands b where b.id = new.brand_id), '') || ' ' ||
    new.concentration::text || ' ' ||
    case new.concentration
      when 'edc' then 'eau de cologne'
      when 'edt' then 'eau de toilette'
      when 'edp' then 'eau de parfum'
      when 'parfum' then 'parfum'
      when 'extrait' then 'extrait de parfum'
      else ''
    end || ' ' ||
    replace(new.slug, '-', ' ')
  );
  return new;
end;
$$;

drop trigger fragrances_set_search_text on public.fragrances;
create trigger fragrances_set_search_text
  before insert or update of name, brand_id, concentration, slug on public.fragrances
  for each row execute function public.fragrances_set_search_text();

-- Recompute for existing rows (touches only search_text through the trigger).
update public.fragrances set name = name;

-- Collection details ------------------------------------------------------------
-- Several bottles of the same fragrance are ONE diary entry with a quantity,
-- never duplicate catalogue rows.
alter table public.user_fragrances
  add column quantity smallint not null default 1,
  add column bottle_sizes_ml smallint[] not null default '{}',
  add constraint user_fragrances_quantity_valid check (quantity between 1 and 99),
  add constraint user_fragrances_bottle_sizes_valid
    check (
      cardinality(bottle_sizes_ml) <= quantity
      and 0 < all (bottle_sizes_ml) and 2000 >= all (bottle_sizes_ml)
    );

-- Column grants: users write their own quantity/sizes (RLS limits rows).
grant insert (quantity, bottle_sizes_ml) on public.user_fragrances to authenticated;
grant update (quantity, bottle_sizes_ml) on public.user_fragrances to authenticated;
