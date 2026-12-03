# Páginas de marca

Diciembre de 2026. Rama `brand-profiles`.

## Qué muestra `/es/brands/<marca>`

- **Cabecera:** ruta «Marcas / Nombre», categoría (nicho, diseñador…), nombre,
  país, año de fundación, años de sus perfumes, descripción, web oficial y
  logotipo. Cada dato solo aparece si existe.
- **Estadísticas reales:** perfumes, en colecciones (y de cuántas personas),
  reseñas, valoraciones, media y el perfume más popular. Las que valen 0 no se
  muestran.
- **Estanterías** (marcas con más de 8 perfumes y al menos 3 perfumes con ese
  dato): más populares, mejor valorados (puntuación bayesiana) y lanzamientos
  recientes. Además, líneas y colecciones: un perfume con sus ediciones y
  flankers.
- **Catálogo completo** de la marca, paginado de 24 en 24, con búsqueda,
  filtros (línea, familia, concentración, acorde y género, solo con los valores
  que tiene la marca) y orden (populares, mejor valorados, más reseñados, más
  recientes, A–Z). Cada tarjeta muestra valoración y número de reseñas.
- Al filtrar u ordenar, las estanterías se ocultan para ir directo a los
  resultados.

## Datos y rendimiento

- Una sola función SQL, `brand_profile(slug)`, calcula todas las cifras y los
  filtros disponibles de una marca en una llamada (migración
  `20261214100000_brand_profiles.sql`). No crea tablas.
- Solo devuelve totales. «En colecciones» cuenta los perfumes marcados como
  «tengo» que no son privados.
- El catálogo de la marca usa el mismo buscador del catálogo general
  (paginado), así que una marca con miles de perfumes no carga todo de golpe.

## Webs oficiales

`data/catalog/brand-websites.txt`: 22 webs oficiales verificadas al importar el
catálogo desde las tiendas de cada marca. La migración solo rellena las que
están vacías.

Falta: logotipos, descripciones y banners. No hay ninguna fuente con licencia,
así que no se han añadido.

## SEO

Título y descripción únicos por marca, URL canónica, hreflang, Open Graph,
tarjeta de X y datos estructurados (`Brand` y `BreadcrumbList`). Las vistas
filtradas o paginadas llevan `noindex, follow`.

## Tests

- pgTAP `16_brand_profile.test.sql` (12 pruebas).
- e2e `brands.spec.ts`: marca grande, marca pequeña, líneas, filtros,
  ordenación, navegación y estadísticas que suben al valorar.
