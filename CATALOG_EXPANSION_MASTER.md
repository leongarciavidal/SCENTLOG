# SCENTLOG — Expansión de las 13 marcas objetivo

Documento maestro del encargo "Penhaligon's & Zara + marcas pendientes".
Complementa a `CATALOG_EXPANSION_PROGRESS.md` (seguimiento general por marca).

- **Fecha:** 2026-12-07 (sesión 1)
- **Inventario inicial:** `data/catalog/expansion/target-brands-initial-2026-12-07.txt` (recuentos) y `target-brands-initial-records-2026-12-07.txt` (fichas de Zara, Valentino, Jo Malone y Orto Parisi).
- **Datos:**
  - `data/catalog/fragrances/66-penhaligons-2026-12.txt`
  - `data/catalog/fragrances/67-zara-2026-12.txt`
  - `data/catalog/fragrances/68-target-brands-2026-12.txt`
- **Migración:** `supabase/migrations/20261219100000_catalogue_target_brands.sql`. Es idempotente: no borra nada y los campos vacíos no sobrescriben datos.

## Cómo se calcula el "% documentado"

Para cada perfume se cuentan 6 campos: concentración distinta de "other", año, perfumista, pirámide de notas, género y fuente. El porcentaje es la media de campos rellenos dividida entre 6. Se calculó sobre la base de datos local tras importar.

## Resumen de las 13 marcas

| # | Marca | Existía | Inicial | Actual | Nuevos | % doc. | Estado |
|---|---|---|---:|---:|---:|---:|---|
| 1 | Penhaligon's | No (creada) | 0 | 123 | 123 | 49 % | Investigada (catálogo actual + histórico de Wikipedia); faltan notas |
| 2 | Zara | Sí | 12 | 242 | 230 | 34 % | Catálogo actual investigado; histórico pendiente |
| 3 | Carner Barcelona | Sí | 37 | 37 | 0 | 36 % | Tienda oficial revisada (lote B): sin perfumes nuevos |
| 4 | Initio Parfums Privés | Sí | 21 | 21 | 0 | 28 % | Tienda oficial revisada (lote B): sin perfumes nuevos |
| 5 | Sospiro | No (creada) | 0 | 30 | 30 | 17 % | Tienda oficial importada; sin concentración ni notas en la fuente |
| 6 | Valentino | Sí | 5 | 18 | 13 | 50 % | Web oficial bloqueada; históricos de Wikipedia |
| 7 | Lorenzo Pazzaglia | No | 0 | 0 | 0 | — | Bloqueada: web con protección antibots; sin fuente alternativa fiable |
| 8 | Xerjoff | Sí | 145 | 146 | 1 | 43 % | Tienda oficial comparada (lote B, +17) y Wikipedia (+1) |
| 9 | Rayhaan | Sí | 45 | 45 | 0 | 33 % | Tienda oficial revisada: sin perfumes nuevos |
| 10 | Louis Vuitton | No | 0 | 0 | 0 | — | Bloqueada: web sin acceso automático; Wikipedia no lista perfumes |
| 11 | Orto Parisi | Sí | 13 | 13 | 0 | 27 % | Tienda oficial revisada (12 productos): sin perfumes nuevos |
| 12 | Jo Malone London | Sí | 3 | 3 | 0 | 56 % | Bloqueada: web devuelve 403; Wikipedia solo nombra Wood Sage & Sea Salt (ya existe) |
| 13 | Etat Libre d'Orange | Sí | 37 | 37 | 0 | 18 % | Tienda oficial revisada; Wikipedia no lista perfumes |

**Ninguna marca está "Completada".** En todas falta, como mínimo, la pirámide de notas, y en varias el catálogo histórico.

## 1. Penhaligon's

| Concepto | Valor |
|---|---|
| Perfumes existentes al empezar | 0 (la marca no existía) |
| Identificados | 126 (77 en los sitemaps oficiales actuales + 49 históricos en Wikipedia) |
| Importados | 123 |
| Fichas enriquecidas | 67 con año y/o perfumista contrastados en Wikipedia (`ysrc=wikipedia`) |
| Descatalogados encontrados | 46 históricos que no están en la web actual (estado no confirmado: Wikipedia no dice cuáles siguen a la venta) |
| Variantes detectadas | 7 enlazadas al original: 4 "Intense", Endymion Concentré, Halfeti Leather y Halfeti Cedar. Empressa y Racquets tienen EDT y EDP. |
| Duplicados evitados | Las páginas "unboxed", las muestras, los 5/10/15 ml y la duplicidad "Mister/Mr Thompson" |
| % documentado | 49 % |

**Fuentes**
- Sitemaps oficiales de producto de penhaligons.com (Reino Unido, EE. UU. e internacional): nombre y concentración.
- Artículo de Wikipedia "Penhaligon's" (fuente secundaria): años, perfumistas y nombres históricos.
- Año de fundación (1870): web oficial ("Established 1870").

**Colecciones**

| Colección | Estado |
|---|---|
| Portraits | Investigada en la web actual: todos los perfumes del sitemap, incluidos los Intense. |
| Trade Routes | Investigada en la web actual: Halfeti y variantes, Empressa, Luna, Babylon, Cairo, Vaara, Oud de Nil, Agarwood, AlUla… |
| British Tales | Los perfumes del sitemap están incluidos, pero la web no indica qué colección es cada uno. No se ha guardado la colección porque la base de datos no tiene ese campo (ver propuesta de esquema). |
| Históricas y vintage | Solo lo que recoge Wikipedia. Faltan catálogos antiguos o fuentes de archivo. |

**Incidencias**
- No importados:
  - "Eau de Audacity": el enlace oficial dice "Eau the Audacity".
  - "The Dandy" (2024): ¿es el mismo que A London Dandy?
  - "Mr Harrod" (2017): ¿es el mismo que The Remarkable Success of Mr Harrod?
- **10 perfumes actuales sin concentración en el enlace oficial** (Ellenisia, Peoneve, English Fern, Equinox Bloom, Lavandula, Malabah, Zizonia, Halfeti Cedar, Cousin Matthew, Mr Harrod): quedan como "other".
- **Penhaligon's no publica las notas ni el perfumista** en datos accesibles. Leer en bloque su servicio interno de productos fue **bloqueado por el sistema de permisos**, y no se ha intentado otra vía.

## 2. Zara

| Concepto | Valor |
|---|---|
| Perfumes existentes al empezar | 12 |
| Identificados | 328 enlaces de perfume en el sitemap oficial (us/en) |
| Importados | 230 |
| Fichas enriquecidas | 0 (las fichas existentes no se tocaron) |
| Descatalogados encontrados | 0: el sitemap solo lista productos actuales |
| Variantes detectadas | 54 enlazadas a su original (Intense, Elixir, Winter, Summer, Absolu, Bloom, Crush…) |
| Duplicados evitados | Amalfi Sunray, Orchid y el resto de existentes; packs de dos, sets y versiones repetidas |
| % documentado | 34 % |

**Fuente:** sitemap oficial de producto de zara.com. Nombre y concentración salen del enlace; los "&" se han recuperado a partir de "---".

**Colecciones**

| Colección | Estado |
|---|---|
| Actuales | Investigadas a través del sitemap: Temptation, Golden Decade, Vanilla, Cocoa Sunset, Vibrant Leather, Night Pour Homme, colección Roma, colección italiana con Jo Loves (Dolce Nostalgia, Firenze per Due…), Aaron Levine… |
| Emotions / Jo Loves | Los productos actuales están incluidos, pero no se ha guardado la colección (no hay campo en la base de datos). |
| Históricas, regionales y descatalogadas | **Pendientes.** Zara no las publica y no hay fuente abierta fiable configurada. |

**Incidencias**
- **Línea infantil:** 61 productos con licencias (Disney, Marvel, Sanrio…) no importados. Decide tú si los quieres.
- **Posibles alias de fichas existentes:**
  - Tobacco 01, Tobacco 02 Intense y Tobacco 01 Frosted Woods: ¿son la antigua Tobacco Collection con otro nombre?
  - "Zaraillusion" frente a "Zara Illusion".
- **No importados:** los packs "Into Red", "Ray of …" y los enlaces con nombre incompleto ("Day/Night a fragrance by…").
- **Vibrant Leather:** la ficha existente dice EDT y la web oficial vende EDP. Se ha añadido la EDP como edición propia.
- **Género:** queda vacío; el enlace no indica si es de hombre o de mujer.

## 3–13. Resto de marcas

**Sospiro (creada)**
- Fuente: tienda oficial sospirointernational.com, confirmada por su ficha de expositor en Pitti Fragranze.
- 30 perfumes. Excluidos: los 15 ml y los sets.
- La tienda no indica concentración ni notas.
- País y año de fundación sin verificar: vacíos.

**Valentino**
- Su web oficial tiene protección antibots.
- Añadidos 13 perfumes de la lista de Wikipedia, con año y género (confianza baja): Valentino Classique, Vendetta, Very Valentino (mujer y hombre), Valentino Gold, V, V Absolu, V Été, Rock'n'Rose, V pour Homme, Rock'n'Rose Couture, Valentina y Voce Viva.
- Las líneas actuales (Born in Roma, Uomo) ya existían.
- Falta revisar a mano las concentraciones y las líneas recientes.

**Xerjoff**
- La tienda oficial ya se comparó en el lote B (+17, sobre todo la línea Casamorati).
- Hoy se ha añadido Scent of Dark (2021, con Tony Iommi), citado en Wikipedia.
- Pendientes de decidir: las ediciones de frasco (Blank Page, Anniversary, Duran Duran NeoRio por colores).

**Carner Barcelona, Initio, Rayhaan, Orto Parisi, Etat Libre d'Orange**
- Sus tiendas oficiales se revisaron entera en el lote B: lo que no estaba eran velas, productos de cuerpo, muestras o sets.
- Faltan los descatalogados y las pirámides; no hay fuente abierta fiable configurada.

**Bloqueadas: Lorenzo Pazzaglia, Louis Vuitton y Jo Malone London**
- Sus webs bloquean el acceso automático. No se ha intentado saltar la protección.
- Wikipedia no da listas útiles.
- Necesitan revisión manual en la web oficial o un dataset con licencia.

## Descripciones e imágenes

- **Descripciones editoriales:** no se han escrito. Una descripción honesta necesita al menos la pirámide o los acordes, y casi ninguna de estas fichas los tiene. Escribirlas solo con el nombre sería inventar. Quedan pendientes para cuando haya notas verificadas.
- **Imágenes:** ninguna fuente consultada ofrece imágenes con licencia compatible. Se mantiene el placeholder.

## Propuesta de esquema (pendiente de aprobación)

Para guardar todo lo que pide el encargo hacen falta campos que hoy no existen:

- colección o línea;
- tipo de lanzamiento;
- estado comercial con más valores que sí/no;
- alias y referencias o códigos de producto;
- varias fuentes por perfume, con el dato que respalda cada una;
- licencia de imagen.

Está detallado en `CATALOG_EXPANSION_PROGRESS.md`. **No se ha cambiado el esquema.**

## Próximos pasos

1. Aprobar o rechazar la ampliación del esquema (colecciones, alias, fuentes por campo).
2. Decidir sobre la línea infantil de Zara y las ediciones de frasco de Xerjoff.
3. Conseguir una fuente legítima de notas y perfumistas: revisión manual o dataset con licencia.
4. Revisión manual en sus webs oficiales: Lorenzo Pazzaglia, Louis Vuitton, Jo Malone London y Valentino.
