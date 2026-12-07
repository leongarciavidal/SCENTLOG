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
<!-- report:end -->
