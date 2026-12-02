-- =============================================================================
-- Catalogue corrections (approved): concentration per the official brand site
-- -----------------------------------------------------------------------------
--   Xerjoff Alexandria II   EDP → Parfum   (xerjoff.com sells it as "parfum")
--   Initio Musk Therapy     EDP → Extrait  (initioparfums.com lists Extrait)
--
-- The existing rows are updated in place (same id), so collections, ratings,
-- reviews and lists that reference them are kept. The slug follows the
-- concentration, as for every other record. Nothing is deleted. Skipped if a
-- row with the new slug already exists.
-- =============================================================================

update public.fragrances
set concentration = 'parfum', slug = 'xerjoff-alexandria-ii-parfum'
where slug = 'xerjoff-alexandria-ii-edp'
  and not exists (select 1 from public.fragrances where slug = 'xerjoff-alexandria-ii-parfum');

update public.fragrances
set concentration = 'extrait', slug = 'initio-musk-therapy-extrait'
where slug = 'initio-musk-therapy-edp'
  and not exists (select 1 from public.fragrances where slug = 'initio-musk-therapy-extrait');
