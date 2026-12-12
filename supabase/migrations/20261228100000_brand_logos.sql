-- Brand logos on brand pages.
--
-- brands.logo_url already existed (unused). Each brand now says where its logo
-- comes from:
--   brandfetch  (default) Brandfetch Logo API, hotlinked from their CDN with the
--               public client id. Brandfetch's terms forbid storing, proxying or
--               re-hosting those images, so only the DOMAIN is stored here.
--   official    a logo file from the brand's own resources: logo_url (for light
--               backgrounds) and optionally logo_dark_url (for dark backgrounds).
--   none        never show a logo (e.g. the provider returns a wrong one).
-- logo_domain overrides the domain taken from website_url when the brand's logo
-- lives on another official domain (e.g. ysl.com rather than yslbeauty.com).
-- Admins change all of it through admin_set_brand_logo(); nothing else writes it.

alter table public.brands
  add column if not exists logo_source text not null default 'brandfetch',
  add column if not exists logo_domain text,
  add column if not exists logo_dark_url text,
  add column if not exists logo_updated_at timestamptz;

alter table public.brands drop constraint if exists brands_logo_source_valid;
alter table public.brands add constraint brands_logo_source_valid
  check (logo_source in ('brandfetch', 'official', 'none'));

alter table public.brands drop constraint if exists brands_logo_domain_format;
alter table public.brands add constraint brands_logo_domain_format
  check (logo_domain is null or logo_domain ~ '^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$');

alter table public.brands drop constraint if exists brands_logo_urls_https;
alter table public.brands add constraint brands_logo_urls_https
  check ((logo_url is null or logo_url ~ '^https://')
     and (logo_dark_url is null or logo_dark_url ~ '^https://'));

alter table public.brands drop constraint if exists brands_logo_official_has_url;
alter table public.brands add constraint brands_logo_official_has_url
  check (logo_source <> 'official' or logo_url is not null);

-- Official websites researched for the catalogue (data/catalog/sources/brand-sites.json).
-- Only fills brands that have none; never overwrites a stored website.
update public.brands b set website_url = s.url
from (values
  ('abercrombie-fitch', 'https://www.abercrombie.com'),
  ('acqua-di-parma', 'https://www.acquadiparma.com'),
  ('adolfo-dominguez', 'https://www.adolfodominguez.com'),
  ('afnan', 'https://afnan.com'),
  ('ajmal', 'https://www.ajmal.com'),
  ('al-haramain', 'https://www.alharamainperfumes.com'),
  ('amouage', 'https://amouage.com'),
  ('antonio-banderas', 'https://www.antoniobanderasperfumes.com'),
  ('ariana-grande', 'https://www.arianagrandefragrances.com'),
  ('armaf', 'https://armaf.com'),
  ('atelier-des-ors', 'https://atelierdesors.com'),
  ('azzaro', 'https://www.azzaro.com'),
  ('bdk-parfums', 'https://bdkparfums.com'),
  ('bentley', 'https://shop.bentleymotors.com'),
  ('burberry', 'https://www.burberry.com'),
  ('bvlgari', 'https://www.bulgari.com'),
  ('byredo', 'https://www.byredo.com'),
  ('calvin-klein', 'https://www.calvinklein.us'),
  ('carner-barcelona', 'https://www.carnerbarcelona.com'),
  ('carolina-herrera', 'https://www.carolinaherrera.com'),
  ('chanel', 'https://www.chanel.com'),
  ('chloe', 'https://www.chloe.com'),
  ('clean-beauty-collective', 'https://cleanbeauty.com'),
  ('clive-christian', 'https://www.clivechristian.com'),
  ('coach', 'https://www.coach.com'),
  ('creed', 'https://www.creedboutique.com'),
  ('davidoff', 'https://www.zinodavidoff.com'),
  ('dior', 'https://www.dior.com'),
  ('diptyque', 'https://www.diptyqueparis.com'),
  ('dolce-gabbana', 'https://www.dolcegabbana.com'),
  ('ds-durga', 'https://dsanddurga.com'),
  ('electimuss', 'https://www.electimuss.com'),
  ('ellis-brooklyn', 'https://ellisbrooklyn.com'),
  ('essential-parfums', 'https://essentialparfums.com'),
  ('etat-libre-d-orange', 'https://www.etatlibredorange.com'),
  ('ferragamo', 'https://www.ferragamo.com'),
  ('floraiku', 'https://floraiku.com'),
  ('fragrance-world', 'https://fragranceworld.com'),
  ('frederic-malle', 'https://www.fredericmalle.com'),
  ('french-avenue', 'https://frenchavenue.com'),
  ('giorgio-armani', 'https://www.armanibeauty.com'),
  ('gisada', 'https://www.gisada.com'),
  ('givenchy', 'https://www.givenchybeauty.com'),
  ('goldfield-banks', 'https://goldfieldandbanks.com'),
  ('gucci', 'https://www.gucci.com'),
  ('guerlain', 'https://www.guerlain.com'),
  ('guess', 'https://www.guess.com'),
  ('halloween', 'https://www.halloweenperfume.com'),
  ('henry-rose', 'https://henryrose.com'),
  ('hermes', 'https://www.hermes.com'),
  ('histoires-de-parfums', 'https://histoiresdeparfums.com'),
  ('hugo-boss', 'https://www.hugoboss.com'),
  ('imaginary-authors', 'https://imaginaryauthors.com'),
  ('initio', 'https://www.initioparfums.com'),
  ('issey-miyake', 'https://www.isseymiyakeparfums.com'),
  ('jean-paul-gaultier', 'https://www.jeanpaulgaultier.com'),
  ('jimmy-choo', 'https://www.jimmychoo.com'),
  ('jo-malone-london', 'https://www.jomalone.com'),
  ('juliette-has-a-gun', 'https://juliettehasagun.com'),
  ('kayali', 'https://kayali.com'),
  ('kenzo', 'https://www.kenzoparfums.com'),
  ('khadlaj', 'https://khadlaj-perfumes.com'),
  ('kilian-paris', 'https://www.bykilian.com'),
  ('lacoste', 'https://www.lacoste.com'),
  ('lancome', 'https://www.lancome.com'),
  ('lattafa', 'https://www.lattafa.com'),
  ('le-labo', 'https://www.lelabofragrances.com'),
  ('loewe', 'https://www.loewe.com'),
  ('lorenzo-pazzaglia', 'https://www.lorenzopazzaglia.com'),
  ('maison-crivelli', 'https://maisoncrivelli.com'),
  ('maison-francis-kurkdjian', 'https://www.franciskurkdjian.com'),
  ('maison-louis-marie', 'https://maisonlouismarie.com'),
  ('maison-margiela', 'https://www.maisonmargiela-fragrances.com'),
  ('maison-matine', 'https://maisonmatine.com'),
  ('mancera', 'https://www.manceraparfums.com'),
  ('marc-antoine-barrois', 'https://marcantoinebarrois.com'),
  ('marc-jacobs', 'https://www.marcjacobs.com'),
  ('memo-paris', 'https://memoparis.com'),
  ('mercadona', 'https://tienda.mercadona.es'),
  ('mercedes-benz', 'https://parfums.mercedes-benz.com'),
  ('mizensir', 'https://mizensir.com'),
  ('montale', 'https://www.montaleparfums.com'),
  ('montblanc', 'https://www.montblanc.com'),
  ('moschino', 'https://www.moschino.com'),
  ('mugler', 'https://www.mugler.com'),
  ('narciso-rodriguez', 'https://www.narcisorodriguez.com'),
  ('nasomatto', 'https://nasomatto.com'),
  ('nautica', 'https://www.nautica.com'),
  ('nishane', 'https://nishane.com'),
  ('ormonde-jayne', 'https://ormondejayne.com'),
  ('orto-parisi', 'https://ortoparisi.com'),
  ('parfums-de-marly', 'https://parfums-de-marly.com'),
  ('paris-corner', 'https://pariscornerperfumes.com'),
  ('penhaligons', 'https://www.penhaligons.com'),
  ('police', 'https://www.policelifestyle.com'),
  ('prada', 'https://www.prada-beauty.com'),
  ('rabanne', 'https://www.rabanne.com'),
  ('ralph-lauren', 'https://www.ralphlaurenfragrances.com'),
  ('rasasi', 'https://www.rasasi.com'),
  ('rayhaan', 'https://rayhaanperfumes.me'),
  ('riiffs', 'https://riiffs.com'),
  ('rochas', 'https://www.rochas.com'),
  ('roja-parfums', 'https://rojaparfums.com'),
  ('snif', 'https://snif.co'),
  ('sniff-london', 'https://sniff-london.com'),
  ('sospiro', 'https://sospirointernational.com'),
  ('str8', 'https://www.str8fragrances.com'),
  ('swiss-arabian', 'https://swissarabian.com'),
  ('the-different-company', 'https://thedifferentcompany.com'),
  ('theodoros-kalotinis', 'https://www.theodoroskalotinis.com'),
  ('tiziana-terenzi', 'https://tizianaterenzi.com'),
  ('tom-ford', 'https://www.tomfordbeauty.com'),
  ('tous', 'https://www.tous.com'),
  ('valentino', 'https://www.valentino-beauty.com'),
  ('versace', 'https://www.versace.com'),
  ('viktor-rolf', 'https://www.viktor-rolf.com'),
  ('vilhelm-parfumerie', 'https://vilhelmparfumerie.com'),
  ('xerjoff', 'https://www.xerjoff.com'),
  ('yves-saint-laurent', 'https://www.yslbeauty.com'),
  ('zara', 'https://www.zara.com'),
  ('zoologist', 'https://zoologistperfumes.com')
) as s(slug, url)
where b.slug = s.slug and b.website_url is null;

-- Houses whose perfume site is a licensee store: their logo is the house's own.
update public.brands b set logo_domain = s.domain
from (values
  ('yves-saint-laurent', 'ysl.com'),
  ('giorgio-armani', 'armani.com'),
  ('prada', 'prada.com'),
  ('valentino', 'valentino.com'),
  ('tom-ford', 'tomford.com'),
  ('lattafa', 'lattafa.com')
) as s(slug, domain)
where b.slug = s.slug and b.logo_domain is null;

-- Admin-only change of a brand's logo settings.
create or replace function public.admin_set_brand_logo(
  p_brand_id uuid,
  p_source text,
  p_domain text default null,
  p_logo_url text default null,
  p_logo_dark_url text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.brands set
    logo_source = p_source,
    logo_domain = nullif(lower(trim(p_domain)), ''),
    logo_url = nullif(trim(p_logo_url), ''),
    logo_dark_url = nullif(trim(p_logo_dark_url), ''),
    logo_updated_at = now()
  where id = p_brand_id;
  if not found then
    raise exception 'brand not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_set_brand_logo(uuid, text, text, text, text) from public, anon;
grant execute on function public.admin_set_brand_logo(uuid, text, text, text, text) to authenticated;
