# SCENTLOG — Fuentes oficiales de los perfumes

Documento de seguimiento del campo **«Fuente»** de la ficha de cada perfume. Sirve
para continuar el trabajo en otra sesión sin repetir búsquedas.

## Cómo funciona

- **Dónde se guarda:** columnas de `public.fragrances` (migración
  `20261220100000_fragrance_sources.sql`):
  `source_url`, `source_status` (verified · pending · not_found · vacío = sin
  investigar), `source_kind` (official_product · official_catalog ·
  authorized_retailer · third_party), `source_domain`, `verified_on`,
  `source_checked_at`, `source_http_status`, `source_candidate_url`, `source_note`.
- **Qué se muestra en la ficha:** solo `verified` y nunca `third_party`. El resto se
  queda como «Ficha editorial».
- **Protección:** una fuente verificada no la puede pisar una importación del
  catálogo (trigger `fragrances_guard_source`). Una alternativa mejor se guarda en
  `source_candidate_url` y espera revisión.
- **Panel interno:** `/admin/sources` (solo administradores). Desde ahí se ve la
  cobertura, se revisan pendientes, no encontrados, enlaces rotos y alternativas,
  se corrige una URL a mano, se comprueba un enlace o se manda a investigar de nuevo.

## Cómo continuar

```bash
npm run catalog:sources -- probe --brand <slug> --refresh   # tras cambiar brand-sites.json
npm run catalog:sources -- research --brand <slug>          # solo lo que falta
npm run catalog:sources -- research --brand <slug> --refresh  # volver a investigar
npm run catalog:sources -- migrate --out supabase/migrations/<timestamp>_fragrance_sources_<lote>.sql
npm run catalog:sources -- report --md CATALOG_SOURCES_PROGRESS.md
```

- Estado por perfume: `data/catalog/sources/state.json` (no se repite lo que ya está).
- Web oficial de cada marca: `data/catalog/sources/brand-sites.json`.
- Último sondeo de cada web: `data/catalog/sources/sites.json`.

## Reglas de verificación

1. Solo la web oficial de la marca (o su distribuidor oficial si la web propia no
   es accesible). Nunca Fragrantica, Parfumo, Wikipedia, Amazon, Notino, Druni,
   Primor, blogs ni tiendas de terceros.
2. **Verificado** = el nombre del producto que publica la página oficial (o el
   registro del producto en la propia tienda) es exactamente el del perfume, la
   concentración no lo contradice y la URL responde 200 en el dominio de la marca
   tras seguir redirecciones. Se guarda la URL canónica.
3. **Pendiente** = parece correcto pero falta algo: solo difiere en palabras de
   género («for Men»), la concentración no consta y la marca tiene varias
   versiones, solo aparece en una página de colección, o la web bloquea la
   comprobación automática y hay un enlace oficial previo sin recomprobar.
4. **No encontrado** = no hay página oficial válida. Nunca se usa la página de otro
   perfume como sustituto.
5. Se respeta `robots.txt`, una petición cada ~1 s por web, User-Agent identificable
   y no se guarda contenido de las páginas (solo URL, estado y una nota).

## Resultados

<!-- report:start -->
| Métrica | Valor |
|---|---:|
| Perfumes analizados | 2665 |
| Con algún enlace antes | 2215 (83.1 %) |
| Con enlace oficial propio del perfume antes (sin verificar) | 1011 (37.9 %) |
| **Verificados ahora** (página oficial del perfume exacto) | **1878 (70.5 %)** |
| Fuentes oficiales nuevas o mejoradas | 1337 |
| Pendientes de revisión | 363 |
| No encontrados | 419 |
| Errores | 5 |
| Sin investigar | 0 |

| Marca | Perfumes | Verificados | % | Pendientes | No encontrados | Errores | Web | Método |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Armaf | 282 | 278 | 98.6 % | 0 | 4 | 0 | armaf.com | tienda Shopify |
| Zara | 242 | 0 | 0.0 % | 238 | 4 | 0 | zara.com | web no accesible (403) |
| Xerjoff | 146 | 141 | 96.6 % | 2 | 3 | 0 | xerjoff.com | tienda Shopify |
| Khadlaj | 136 | 136 | 100.0 % | 0 | 0 | 0 | khadlaj-perfumes.com | tienda Shopify |
| Penhaligon's | 123 | 0 | 0.0 % | 81 | 42 | 0 | penhaligons.com | sitemap + página |
| Paris Corner | 101 | 99 | 98.0 % | 1 | 1 | 0 | pariscornerperfumes.com | tienda Shopify |
| Afnan | 76 | 73 | 96.1 % | 0 | 3 | 0 | afnan.com | tienda Shopify |
| Amouage | 67 | 66 | 98.5 % | 1 | 0 | 0 | amouage.com | tienda Shopify |
| Roja Parfums | 58 | 56 | 96.6 % | 0 | 2 | 0 | rojaparfums.com | tienda Shopify |
| Diptyque | 48 | 48 | 100.0 % | 0 | 0 | 0 | diptyqueparis.com | tienda Shopify |
| Rayhaan | 45 | 45 | 100.0 % | 0 | 0 | 0 | rayhaanperfumes.me | tienda Shopify |
| Mizensir | 43 | 43 | 100.0 % | 0 | 0 | 0 | mizensir.com | tienda Shopify |
| Zoologist | 43 | 43 | 100.0 % | 0 | 0 | 0 | zoologistperfumes.com | tienda Shopify |
| Memo Paris | 40 | 40 | 100.0 % | 0 | 0 | 0 | memoparis.com | tienda Shopify |
| Carner Barcelona | 37 | 22 | 59.5 % | 0 | 15 | 0 | carnerbarcelona.com | tienda Shopify |
| Etat Libre d'Orange | 37 | 37 | 100.0 % | 0 | 0 | 0 | etatlibredorange.com | tienda Shopify |
| Clean Beauty Collective | 36 | 36 | 100.0 % | 0 | 0 | 0 | cleanbeauty.com | tienda Shopify |
| Kayali | 36 | 36 | 100.0 % | 0 | 0 | 0 | kayali.com | tienda Shopify |
| Creed | 34 | 33 | 97.1 % | 0 | 1 | 0 | creedboutique.com | tienda Shopify |
| Parfums de Marly | 34 | 34 | 100.0 % | 0 | 0 | 0 | parfums-de-marly.com | tienda Shopify |
| Snif | 33 | 33 | 100.0 % | 0 | 0 | 0 | snif.co | tienda Shopify |
| Floraïku | 31 | 31 | 100.0 % | 0 | 0 | 0 | floraiku.com | tienda Shopify |
| Vilhelm Parfumerie | 31 | 30 | 96.8 % | 0 | 1 | 0 | vilhelmparfumerie.com | tienda Shopify |
| Juliette Has a Gun | 30 | 30 | 100.0 % | 0 | 0 | 0 | juliettehasagun.com | tienda Shopify |
| Sospiro | 30 | 30 | 100.0 % | 0 | 0 | 0 | sospirointernational.com | tienda Shopify |
| D.S. & Durga | 29 | 29 | 100.0 % | 0 | 0 | 0 | dsanddurga.com | tienda Shopify |
| Histoires de Parfums | 29 | 27 | 93.1 % | 0 | 2 | 0 | histoiresdeparfums.com | tienda Shopify |
| Imaginary Authors | 29 | 29 | 100.0 % | 0 | 0 | 0 | imaginaryauthors.com | tienda Shopify |
| Ormonde Jayne | 29 | 28 | 96.6 % | 0 | 1 | 0 | ormondejayne.com | tienda Shopify |
| Atelier des Ors | 28 | 28 | 100.0 % | 0 | 0 | 0 | atelierdesors.com | tienda Shopify |
| Lattafa | 28 | 18 | 64.3 % | 1 | 9 | 0 | lattafa-usa.com | tienda Shopify |
| BDK Parfums | 26 | 26 | 100.0 % | 0 | 0 | 0 | bdkparfums.com | tienda Shopify |
| The Different Company | 25 | 23 | 92.0 % | 0 | 2 | 0 | thedifferentcompany.com | tienda Shopify |
| Chanel | 21 | 0 | 0.0 % | 0 | 21 | 0 | chanel.com | web no accesible (403) |
| Initio Parfums Privés | 21 | 21 | 100.0 % | 0 | 0 | 0 | initioparfums.com | tienda Shopify |
| Maison Crivelli | 21 | 21 | 100.0 % | 0 | 0 | 0 | maisoncrivelli.com | tienda Shopify |
| Swiss Arabian | 21 | 21 | 100.0 % | 0 | 0 | 0 | swissarabian.com | tienda Shopify |
| Goldfield & Banks | 20 | 20 | 100.0 % | 0 | 0 | 0 | goldfieldandbanks.com | tienda Shopify |
| Issey Miyake | 19 | 0 | 0.0 % | 10 | 9 | 0 | isseymiyakeparfums.com | sitemap + página |
| Valentino | 18 | 0 | 0.0 % | 0 | 18 | 0 | valentino-beauty.com | web no accesible (403) |
| Ellis Brooklyn | 17 | 16 | 94.1 % | 0 | 1 | 0 | ellisbrooklyn.com | tienda Shopify |
| Maison Matine | 17 | 17 | 100.0 % | 0 | 0 | 0 | maisonmatine.com | tienda Shopify |
| Tom Ford | 17 | 15 | 88.2 % | 0 | 2 | 0 | tomfordbeauty.com | tienda Shopify |
| Dior | 15 | 0 | 0.0 % | 0 | 15 | 0 | dior.com | web no accesible (403) |
| Essential Parfums | 14 | 14 | 100.0 % | 0 | 0 | 0 | essentialparfums.com | tienda Shopify |
| Giorgio Armani | 13 | 0 | 0.0 % | 0 | 13 | 0 | armanibeauty.com | web no accesible (403) |
| Orto Parisi | 13 | 12 | 92.3 % | 0 | 1 | 0 | ortoparisi.com | tienda Shopify |
| French Avenue | 12 | 9 | 75.0 % | 0 | 3 | 0 | frenchavenue.com | tienda Shopify |
| Nasomatto | 12 | 12 | 100.0 % | 0 | 0 | 0 | nasomatto.com | tienda Shopify |
| Yves Saint Laurent | 12 | 0 | 0.0 % | 0 | 12 | 0 | yslbeauty.com | web no accesible (403) |
| Henry Rose | 11 | 11 | 100.0 % | 0 | 0 | 0 | henryrose.com | tienda Shopify |
| Rabanne | 11 | 0 | 0.0 % | 10 | 1 | 0 | rabanne.com | sitemap + página |
| Sniff London | 11 | 11 | 100.0 % | 0 | 0 | 0 | sniff-london.com | tienda Shopify |
| Jean Paul Gaultier | 10 | 0 | 0.0 % | 10 | 0 | 0 | jeanpaulgaultier.com | sitemap + página |
| Maison Francis Kurkdjian | 10 | 0 | 0.0 % | 0 | 10 | 0 | franciskurkdjian.com | web no accesible (403) |
| Calvin Klein | 9 | 0 | 0.0 % | 0 | 9 | 0 | calvinklein.us | web no accesible (403) |
| Dolce & Gabbana | 9 | 1 | 11.1 % | 0 | 8 | 0 | dolcegabbana.com | sitemap + página |
| Frédéric Malle | 9 | 0 | 0.0 % | 0 | 9 | 0 | fredericmalle.com | web no accesible (403) |
| Versace | 9 | 0 | 0.0 % | 0 | 9 | 0 | versace.com | web no accesible (403) |
| Guerlain | 8 | 0 | 0.0 % | 0 | 8 | 0 | guerlain.com | web no accesible (403) |
| Hermès | 8 | 0 | 0.0 % | 0 | 8 | 0 | hermes.com | web no accesible (403) |
| Kilian Paris | 8 | 0 | 0.0 % | 0 | 8 | 0 | bykilian.com | web no accesible (403) |
| Marc-Antoine Barrois | 8 | 8 | 100.0 % | 0 | 0 | 0 | marcantoinebarrois.com | tienda Shopify |
| Maison Alhambra | 8 | 0 | 0.0 % | 0 | 8 | 0 | — | sin web oficial identificada |
| Maison Louis Marie | 8 | 8 | 100.0 % | 0 | 0 | 0 | maisonlouismarie.com | tienda Shopify |
| Prada | 8 | 0 | 0.0 % | 0 | 8 | 0 | prada-beauty.com | web no accesible (403) |
| Ralph Lauren | 8 | 0 | 0.0 % | 1 | 7 | 0 | ralphlaurenfragrances.com | web no accesible (403) |
| Hugo Boss | 7 | 0 | 0.0 % | 0 | 7 | 0 | hugoboss.com | web no accesible (403) |
| Burberry | 7 | 0 | 0.0 % | 1 | 6 | 0 | burberry.com | sitemap + página |
| Byredo | 7 | 0 | 0.0 % | 0 | 7 | 0 | byredo.com | sitemap + página |
| Carolina Herrera | 7 | 4 | 57.1 % | 0 | 3 | 0 | carolinaherrera.com | sitemap + página |
| Givenchy | 7 | 0 | 0.0 % | 0 | 7 | 0 | givenchybeauty.com | web no accesible (403) |
| Le Labo | 7 | 7 | 100.0 % | 0 | 0 | 0 | lelabofragrances.com | sitemap + página |
| Antonio Banderas | 6 | 0 | 0.0 % | 0 | 6 | 0 | antoniobanderasperfumes.com | web no accesible (403) |
| Azzaro | 6 | 0 | 0.0 % | 6 | 0 | 0 | azzaro.com | sitemap + página |
| Bvlgari | 6 | 0 | 0.0 % | 0 | 6 | 0 | bulgari.com | web no accesible (403) |
| Montale | 6 | 6 | 100.0 % | 0 | 0 | 0 | montaleparfums.com | sitemap + página |
| Montblanc | 6 | 0 | 0.0 % | 0 | 6 | 0 | montblanc.com | web no accesible (This operation was aborted) |
| Zimaya | 6 | 0 | 0.0 % | 0 | 6 | 0 | — | sin web oficial identificada |
| Al Haramain | 5 | 0 | 0.0 % | 0 | 0 | 5 | alharamainperfumes.com | sitemap + página |
| Gucci | 5 | 0 | 0.0 % | 0 | 5 | 0 | gucci.com | web no accesible (This operation was aborted) |
| Lacoste | 5 | 0 | 0.0 % | 0 | 5 | 0 | lacoste.com | web no accesible (403) |
| Rasasi | 5 | 0 | 0.0 % | 0 | 5 | 0 | rasasi.com | sitemap + página |
| Adolfo Domínguez | 4 | 3 | 75.0 % | 0 | 1 | 0 | adolfodominguez.com | sitemap + página |
| Ajmal | 4 | 0 | 0.0 % | 0 | 4 | 0 | ajmal.com | sitemap + página |
| Halloween | 4 | 0 | 0.0 % | 0 | 4 | 0 | halloweenperfume.com | web no accesible (ECONNRESET) |
| Loewe | 4 | 0 | 0.0 % | 0 | 4 | 0 | loewe.com | sitemap + página |
| Mancera | 4 | 4 | 100.0 % | 0 | 0 | 0 | manceraparfums.com | sitemap + página |
| Maison Margiela | 4 | 0 | 0.0 % | 0 | 4 | 0 | maisonmargiela-fragrances.com | web no accesible (403) |
| Mercadona | 4 | 0 | 0.0 % | 0 | 4 | 0 | tienda.mercadona.es | sitemap + página |
| Mugler | 4 | 0 | 0.0 % | 0 | 4 | 0 | mugler.com | web no accesible (403) |
| Narciso Rodriguez | 4 | 0 | 0.0 % | 0 | 4 | 0 | narcisorodriguez.com | sitemap + página |
| Nishane | 4 | 4 | 100.0 % | 0 | 0 | 0 | nishane.com | sitemap + página |
| Riiffs | 4 | 0 | 0.0 % | 0 | 4 | 0 | riiffs.com | sitemap + página |
| Tous | 4 | 0 | 0.0 % | 1 | 3 | 0 | tous.com | sitemap + página |
| Viktor&Rolf | 4 | 0 | 0.0 % | 0 | 4 | 0 | viktor-rolf.com | tienda Shopify |
| Clive Christian | 3 | 0 | 0.0 % | 0 | 3 | 0 | clivechristian.com | sitemap + página |
| Davidoff | 3 | 1 | 33.3 % | 0 | 2 | 0 | zinodavidoff.com | sitemap + página |
| Guess | 3 | 0 | 0.0 % | 0 | 3 | 0 | guess.com | web no accesible (403) |
| Jo Malone London | 3 | 0 | 0.0 % | 0 | 3 | 0 | jomalone.com | web no accesible (403) |
| Lancôme | 3 | 0 | 0.0 % | 0 | 3 | 0 | lancome.com | web no accesible (403) |
| Nautica | 3 | 0 | 0.0 % | 0 | 3 | 0 | nautica.com | sitemap + página |
| Rochas | 3 | 2 | 66.7 % | 0 | 1 | 0 | rochas.com | sitemap + página |
| Tiziana Terenzi | 3 | 0 | 0.0 % | 0 | 3 | 0 | tizianaterenzi.com | sitemap + página |
| Acqua di Parma | 2 | 0 | 0.0 % | 0 | 2 | 0 | acquadiparma.com | web no accesible (403) |
| Fragrance World | 2 | 0 | 0.0 % | 0 | 2 | 0 | fragranceworld.com | web no accesible (UNABLE_TO_GET_ISSUER_CERT_LOCALLY) |
| Jimmy Choo | 2 | 0 | 0.0 % | 0 | 2 | 0 | jimmychoo.com | web no accesible (403) |
| Kenzo | 2 | 0 | 0.0 % | 0 | 2 | 0 | kenzoparfums.com | web no accesible (403) |
| Marc Jacobs | 2 | 0 | 0.0 % | 0 | 2 | 0 | marcjacobs.com | web no accesible (403) |
| STR8 | 2 | 2 | 100.0 % | 0 | 0 | 0 | str8fragrances.com | sitemap + página |
| Police | 1 | 0 | 0.0 % | 0 | 1 | 0 | policelifestyle.com | web no accesible (429) |
<!-- report:end -->

## Límites y próximos pasos

- **Webs que bloquean la comprobación automática (403/anti-bot) o no responden:**
  Chanel, Dior, Armani, YSL, Guerlain, Hermès, Versace, Givenchy, MFK, Kilian,
  Valentino, Prada, Zara, Lancôme, Mugler, Bvlgari, Calvin Klein, Frédéric Malle,
  Hugo Boss, Jo Malone, Kenzo, Lacoste, Margiela, Marc Jacobs, Ralph Lauren,
  Acqua di Parma, Antonio Banderas, Jimmy Choo, Guess, Gucci, Montblanc, Police,
  Halloween, Fragrance World. No se ha intentado saltar el bloqueo.
- **Byredo:** su robots.txt solo permite buscadores; se respeta.
- **Penhaligon's, Issey Miyake, Jean Paul Gaultier, Azzaro:** páginas oficiales
  que solo muestran el nombre con JavaScript. Quedan pendientes con el enlace
  candidato para revisarlas a mano en `/admin/sources`.
- **Lattafa:** verificado en su tienda oficial de Norteamérica (lattafa-usa.com),
  marcado como distribuidor autorizado.
- **Maison Alhambra / Zimaya:** sin web oficial utilizable.
- **Al Haramain:** 5 errores de lectura del sitemap; reintentar.
- Siguiente paso recomendado: revisar a mano los pendientes desde el panel
  (aceptar el candidato o poner la URL oficial correcta).
