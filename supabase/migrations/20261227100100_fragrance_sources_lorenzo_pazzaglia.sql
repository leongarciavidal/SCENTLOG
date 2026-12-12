-- Official sources for Lorenzo Pazzaglia (37 fragrances): each product page on
-- www.lorenzopazzaglia.com, name read from the store's own product record,
-- link checked (HTTP 200) on 2026-12-12. Same rules as the sources pipeline:
-- idempotent, updates by slug, never deletes.

with r(slug, url, status, kind, candidate, note, http, checked) as (values
('lorenzo-pazzaglia-adam-and-eve-s-dress-extrait', 'https://www.lorenzopazzaglia.com/prodotto/adam-eves-dress/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-artik-sea-extrait', 'https://www.lorenzopazzaglia.com/prodotto/artik-sea/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-black-sea-extrait', 'https://www.lorenzopazzaglia.com/prodotto/black-sea/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-bloody-smoke-extrait', 'https://www.lorenzopazzaglia.com/prodotto/bloody-smoke/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-carbonara-extrait', 'https://www.lorenzopazzaglia.com/prodotto/carbonara/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-cherry-ink-extrait', 'https://www.lorenzopazzaglia.com/prodotto/cherry-ink/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-choco-raptor-extrait', 'https://www.lorenzopazzaglia.com/prodotto/choco-raptor/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-coffeee-passion-extrait', 'https://www.lorenzopazzaglia.com/prodotto/coffeee-passion/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-dangerous-maryx-extrait', 'https://www.lorenzopazzaglia.com/prodotto/dangerous-maryx/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-dark-florum-extrait', 'https://www.lorenzopazzaglia.com/prodotto/dark-florum/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-dream-sea-extrait', 'https://www.lorenzopazzaglia.com/prodotto/dream-sea/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-esco-pazzo-extrait', 'https://www.lorenzopazzaglia.com/prodotto/esco-pazzo/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-evil-angel-extrait', 'https://www.lorenzopazzaglia.com/prodotto/evil-angel/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-extreme-passion-extrait', 'https://www.lorenzopazzaglia.com/prodotto/extreme-passion/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-ficus-in-fabula-extrait', 'https://www.lorenzopazzaglia.com/prodotto/ficus-in-fabula/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-fom-extrait', 'https://www.lorenzopazzaglia.com/prodotto/fom/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-foresta-magica-extrait', 'https://www.lorenzopazzaglia.com/prodotto/foresta-magica/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-gasoleather-extrait', 'https://www.lorenzopazzaglia.com/prodotto/gasoleather/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-ginfusion-extrait', 'https://www.lorenzopazzaglia.com/prodotto/gin-fusion/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-green-island-extrait', 'https://www.lorenzopazzaglia.com/prodotto/green-island/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-incenso-notturno-extrait', 'https://www.lorenzopazzaglia.com/prodotto/incenso-notturno/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-narcotix-citrus-extrait', 'https://www.lorenzopazzaglia.com/prodotto/narcotix-citrus/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-passion-rose-extrait', 'https://www.lorenzopazzaglia.com/prodotto/passion-rose/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-pax-extrait', 'https://www.lorenzopazzaglia.com/prodotto/pax/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-pink-milk-extrait', 'https://www.lorenzopazzaglia.com/prodotto/pink-milk/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-que-chimba-extrait', 'https://www.lorenzopazzaglia.com/prodotto/que-chimba/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-sex-sea-extrait', 'https://www.lorenzopazzaglia.com/prodotto/sex-sea/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-speachless-extrait', 'https://www.lorenzopazzaglia.com/prodotto/speachless/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-sugar-kisses-extrait', 'https://www.lorenzopazzaglia.com/prodotto/sugar-kisses/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-summer-hammer-extrait', 'https://www.lorenzopazzaglia.com/prodotto/summer-hammer/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-sun-gria-extrait', 'https://www.lorenzopazzaglia.com/prodotto/sun-gria/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-sweet-xplosion-extrait', 'https://www.lorenzopazzaglia.com/prodotto/sweet-xplosion/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-tropikalys-karma-extrait', 'https://www.lorenzopazzaglia.com/prodotto/tropikalys-karma/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-van-exstasyx-extrait', 'https://www.lorenzopazzaglia.com/prodotto/van-exstasyx/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-van-py-rhum-extrait', 'https://www.lorenzopazzaglia.com/prodotto/van-py-rhum/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-van-sea-extrait', 'https://www.lorenzopazzaglia.com/prodotto/van-sea/', 'verified', 'official_product', null, null, 200, '2026-12-12'),
('lorenzo-pazzaglia-vesuviuur-extrait', 'https://www.lorenzopazzaglia.com/prodotto/vesuviuur/', 'verified', 'official_product', null, null, 200, '2026-12-12')
)
update public.fragrances f set
  source_url = case
    when r.url is not null and (f.source_status is distinct from 'verified' or r.status = 'verified') then r.url
    else f.source_url end,
  source_status = case
    when f.source_status = 'verified' and r.status <> 'verified' and f.source_url is not null then 'verified'
    else r.status end,
  source_kind = case
    when r.url is not null then r.kind
    when f.source_status = 'verified' and f.source_url is not null then f.source_kind
    when r.kind = 'third_party' then 'third_party'
    when f.source_url ~ '/collections?/' then 'official_catalog'
    else null end,
  source_candidate_url = case
    when f.source_status = 'verified' and r.status <> 'verified' then coalesce(r.candidate, r.url, f.source_candidate_url)
    else r.candidate end,
  verified_on = case when r.status = 'verified' and r.url is not null then r.checked::date else f.verified_on end,
  data_source = case when r.status = 'verified' and r.url is not null then 'verified' else f.data_source end,
  source_note = r.note,
  source_http_status = r.http,
  source_checked_at = clock_timestamp()
from r
where f.slug = r.slug;
