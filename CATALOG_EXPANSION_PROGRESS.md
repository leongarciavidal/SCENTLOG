# SCENTLOG — Expansión completa del catálogo por marcas

Documento de seguimiento. Se actualiza al final de cada lote.

- **Última actualización:** 2026-12-06 (lotes A y B)
- **Inventario inicial:** `data/catalog/expansion/inventory-2026-12-06.json`
- **Inventario tras el lote A:** `data/catalog/expansion/inventory-after-batch-a.json`
- **Inventario tras el lote B:** `data/catalog/expansion/inventory-after-batch-b.json`
- **Auditoría:** `node --env-file=.env.local scripts/catalog/audit.mjs --json <salida>`

## Resumen

| Métrica | Antes | Tras lote A | Tras lote B |
|---|---:|---:|---:|
| Perfumes | 1.658 | 2.216 | 2.268 |
| Sin notas | 1.536 | 1.903 | 1.951 |
| Con pirámide | 122 | 313 | 317 |
| Sin año | 1.281 | 1.839 | 1.891 |
| Sin perfumista | 1.483 | 2.041 | 2.093 |
| Sin concentración ("other") | 424 | 683 | 706 |
| Sin género | 899 | 1.046 | 1.004 |
| Sin fuente | 493 | 462 | 450 |
| Sin descripción | 1.658 | 2.216 | 2.268 |
| Fichas completas | 75 | 76 | 76 |

Los huecos (año, perfumista, familia) crecen en números absolutos porque las
tiendas oficiales casi nunca publican esos datos y **no se inventan**. Los
perfumes nuevos llevan siempre fuente oficial (`source_url`, fecha de
verificación y nivel de confianza).

## Niveles de confianza

| Nivel del encargo | Cómo se guarda hoy | Significado |
|---|---|---|
| VERIFICADO | `confidence = high` + `source_url` oficial | Dato leído en la web oficial de la marca |
| CONTRASTADO | `confidence = medium` | Coincide en dos o más fuentes de referencia |
| PARCIAL | `confidence = low` | Ficha incompleta o fuente secundaria |
| DESCONOCIDO | campo vacío | No hay dato fiable; no se rellena |

Las pirámides oficiales se marcan con `pyramid=official` en los ficheros de
datos. Solo esas pueden reemplazar una pirámide anterior sin fuente.

## Tabla por marca

Columnas: inicial = perfumes al empezar · actual = perfumes tras importar ·
añadidos · enriquecidos (fichas existentes completadas) · duplicados detectados ·
incidencias · fuentes · estado.

Ninguna marca está "Completada": en las trabajadas solo se ha cubierto el
catálogo **actual** de la tienda oficial. Faltan los perfumes descatalogados e
históricos, que necesitan otra fuente legítima.

| Marca | Inicial | Actual | Añadidos | Enriquecidos | Duplicados | Incidencias | Fuentes | Estado |
|---|---:|---:|---:|---:|---:|---|---|---|
| Acqua di Parma | 2 | — | 0 | 0 | 0 | — | — | Pendiente |
| Adolfo Domínguez | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Afnan | 75 | 76 | 1 | 2 | 0 | Abiyad Mukhallat: etiquetas de género contradictorias, género vacío. Desodorantes excluidos. | afnan.com | Revisión manual necesaria |
| Ajmal | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Al Haramain | 5 | — | 0 | 0 | 0 | — | — | Pendiente |
| Amouage | 60 | 67 | 7 | 5 | 0 | Línea "Essence" sin concentración en la tienda (other). Attars excluidos. | amouage.com | Revisión manual necesaria |
| Antonio Banderas | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Armaf | 12 | 282 | 270 | 0 | 0 | La mayoría sin concentración en la fuente ("other"). 4 flankers sin enlazar a su perfume base. | armaf.com | Revisión manual necesaria |
| Atelier des Ors | 28 | 28 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | atelierdesors.com | Validando |
| Azzaro | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| BDK Parfums | 26 | 26 | 0 | 3 | 0 | — | bdkparfums.com | Validando |
| Burberry | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Bvlgari | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Byredo | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Calvin Klein | 9 | — | 0 | 0 | 0 | — | — | Pendiente |
| Carner Barcelona | 37 | 37 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | carnerbarcelona.com | Validando |
| Carolina Herrera | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Chanel | 21 | — | 0 | 0 | 0 | 2 flanker(s) sin enlazar | — | Pendiente |
| Clean Beauty Collective | 36 | 36 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | cleanbeauty.com | Validando |
| Clive Christian | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Creed | 14 | 34 | 20 | 12 | 0 | Género: Royal Oud u→m, Silver Mountain Water m→u. Pirámide de Aventus reemplazada por la oficial. | creedboutique.com | Revisión manual necesaria |
| D.S. & Durga | 29 | 29 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | dsanddurga.com | Validando |
| Davidoff | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Dior | 15 | — | 0 | 0 | 0 | — | — | Pendiente |
| Diptyque | 9 | 48 | 39 | 0 | 0 | Pirámides solo en prosa: no importadas. Ediciones de fiesta/formatos excluidos. | diptyqueparis.com | Revisión manual necesaria |
| Dolce & Gabbana | 9 | — | 0 | 0 | 0 | — | — | Pendiente |
| Ellis Brooklyn | 13 | 17 | 4 | 0 | 0 | Rollerballs excluidos. | ellisbrooklyn.com | Validando |
| Essential Parfums | 11 | 14 | 3 | 0 | 0 | Versiones extrait de 3 perfumes añadidas como ediciones propias. | essentialparfums.com | Validando |
| Etat Libre d'Orange | 37 | 37 | 0 | 1 | 0 | — | etatlibredorange.com | Validando |
| Floraïku | 30 | 31 | 1 | 0 | 0 | Sand and Skin Limited Edition (edición) no importada. | floraiku.com | Validando |
| Fragrance World | 2 | — | 0 | 0 | 0 | 1 flanker(s) sin enlazar | — | Pendiente |
| French Avenue | 4 | 12 | 8 | 0 | 0 | 134 productos vendidos como "Fragrance World" en la tienda de French Avenue: atribución de marca pendiente. | frenchavenue.com | Revisión manual necesaria |
| Frédéric Malle | 9 | — | 0 | 0 | 0 | — | — | Pendiente |
| Giorgio Armani | 13 | — | 0 | 0 | 0 | — | — | Pendiente |
| Givenchy | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Goldfield & Banks | 20 | 20 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | goldfieldandbanks.com | Validando |
| Gucci | 5 | — | 0 | 0 | 0 | — | — | Pendiente |
| Guerlain | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Guess | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Halloween | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Henry Rose | 11 | 11 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | henryrose.com | Validando |
| Hermès | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Histoires de Parfums | 29 | 29 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | histoiresdeparfums.com | Validando |
| Hugo Boss | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Imaginary Authors | 27 | 29 | 2 | 0 | 0 | Hall of Hallucination (exclusiva oculta) no importado. | imaginaryauthors.com | Validando |
| Initio Parfums Privés | 21 | 21 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | initioparfums.com | Validando |
| Issey Miyake | 19 | — | 0 | 0 | 0 | — | — | Pendiente |
| Jean Paul Gaultier | 10 | — | 0 | 0 | 0 | — | — | Pendiente |
| Jimmy Choo | 2 | — | 0 | 0 | 0 | — | — | Pendiente |
| Jo Malone London | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Juliette Has a Gun | 30 | 30 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | juliettehasagun.com | Validando |
| Kayali | 36 | — | 0 | 0 | 0 | — | — | Pendiente |
| Kenzo | 2 | — | 0 | 0 | 0 | — | — | Pendiente |
| Khadlaj | 2 | 136 | 134 | 0 | 0 | Infini Absolute sin enlazar a Infini. La Fede (submarca) excluida. | khadlaj-perfumes.com | Revisión manual necesaria |
| Kilian Paris | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Lacoste | 5 | — | 0 | 0 | 0 | — | — | Pendiente |
| Lancôme | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Lattafa | 28 | — | 0 | 0 | 0 | — | — | Pendiente |
| Le Labo | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Loewe | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Maison Alhambra | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Maison Crivelli | 21 | — | 0 | 0 | 1 | 1 posible(s) duplicado(s) | — | Pendiente |
| Maison Francis Kurkdjian | 10 | — | 0 | 0 | 0 | — | — | Pendiente |
| Maison Louis Marie | 8 | 8 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | maisonlouismarie.com | Validando |
| Maison Margiela | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Maison Matine | 17 | 17 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | maisonmatine.com | Validando |
| Mancera | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Marc Jacobs | 2 | — | 0 | 0 | 0 | — | — | Pendiente |
| Marc-Antoine Barrois | 5 | 8 | 3 | 0 | 0 | — | marcantoinebarrois.com | Validando |
| Memo Paris | 40 | 40 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | memoparis.com | Validando |
| Mercadona | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Mizensir | 42 | 43 | 1 | 0 | 0 | La tienda tiene casi 600 productos, la mayoría de hogar y viaje; solo 1 perfume nuevo. | mizensir.com | Validando |
| Montale | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Montblanc | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Mugler | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Narciso Rodriguez | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Nasomatto | 4 | 12 | 8 | 4 | 0 | — | nasomatto.com | Validando |
| Nautica | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Nishane | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Ormonde Jayne | 29 | 29 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | ormondejayne.com | Validando |
| Orto Parisi | 13 | 13 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | ortoparisi.com | Validando |
| Parfums de Marly | 14 | 34 | 20 | 14 | 0 | Género u→m en Oajan, Galloway, Kalan, Carlisle (según tienda oficial). Pirámide de Layton reemplazada por la oficial. | parfums-de-marly.com | Revisión manual necesaria |
| Paris Corner | 101 | — | 0 | 0 | 0 | — | — | Pendiente |
| Police | 1 | — | 0 | 0 | 0 | — | — | Pendiente |
| Prada | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Rabanne | 11 | — | 0 | 0 | 0 | — | — | Pendiente |
| Ralph Lauren | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Rasasi | 5 | — | 0 | 0 | 0 | — | — | Pendiente |
| Rayhaan | 45 | 45 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | rayhaanperfumes.me | Validando |
| Riiffs | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Rochas | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Roja Parfums | 2 | 58 | 56 | 1 | 0 | Elysium Pour Homme: registro existente con concentración "other" pendiente de revisar. Ediciones Crystal/Harry Potter excluidas. | rojaparfums.com | Revisión manual necesaria |
| Snif | 19 | 33 | 14 | 0 | 0 | Productos ocultos/duplicados de la tienda descartados. | snif.co | Validando |
| Sniff London | 11 | 11 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | sniff-london.com | Validando |
| STR8 | 2 | — | 0 | 0 | 0 | — | — | Pendiente |
| Swiss Arabian | 21 | 21 | 0 | 0 | 0 | 77 productos sin tipo: mezcla de aceites concentrados (CPO), bakhoor y artículos "no a la venta". No importados hasta revisarlos a mano. | swissarabian.com | Revisión manual necesaria |
| The Different Company | 23 | 25 | 2 | 0 | 0 | Le 15 es edición limitada. | thedifferentcompany.com | Validando |
| Tiziana Terenzi | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Tom Ford | 17 | — | 0 | 0 | 0 | 1 flanker(s) sin enlazar | — | Pendiente |
| Tous | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Valentino | 5 | — | 0 | 0 | 0 | — | — | Pendiente |
| Versace | 9 | — | 0 | 0 | 0 | — | — | Pendiente |
| Viktor&Rolf | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Vilhelm Parfumerie | 31 | 31 | 0 | 1 | 0 | Ediciones especiales (Dear Polly, Morning Chess) no importadas. | vilhelmparfumerie.com | Validando |
| Xerjoff | 128 | 145 | 17 | 89 | 0 | Línea Casamorati (vendedor "CM") añadida bajo Xerjoff. Ediciones de botella (Blank Page, Anniversary, Pride, Crystal, Duran Duran NeoRio por colores) y "Harrods" no importadas: pendientes de decidir si son perfumes distintos. 1888: género u→m según la tienda. | xerjoff.com | Revisión manual necesaria |
| Yves Saint Laurent | 12 | — | 0 | 0 | 0 | — | — | Pendiente |
| Zara | 12 | — | 0 | 0 | 0 | — | — | Pendiente |
| Zimaya | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Zoologist | 43 | 43 | 0 | 0 | 0 | Tienda oficial revisada: sin perfumes nuevos (solo velas, cuerpo, muestras o ediciones). | zoologistperfumes.com | Validando |

## Método del lote A

1. **Fuente:** catálogo público de productos de las tiendas oficiales
   (`/products.json`). Es un listado público que la propia tienda ofrece; no se
   salta ningún bloqueo ni se usa Fragrantica.
2. **Limpieza:** se quitan códigos de referencia, tamaños, sets, muestras,
   recargas, velas y productos corporales. Los nombres se normalizan
   (p. ej. números romanos en Armaf).
3. **Concentración:** se toma del título o de la ficha oficial. Si la fuente no
   la dice, queda como `other`; no se adivina.
4. **Pirámide:** solo se guarda si todas las notas existen en el vocabulario
   (`data/catalog/notes.txt`). Si alguna no encaja, se descarta entera para no
   publicar pirámides a medias.
5. **Duplicados:** se compara marca + nombre normalizado + concentración. La
   generación de SQL vuelve a comprobar slugs y ediciones únicas.
6. **Importación:** migración idempotente
   `supabase/migrations/20261217100000_catalogue_brand_expansion_1.sql`. Nunca
   borra perfumes y los campos vacíos no sobrescriben datos guardados.

## Lote B (2026-12-06)

- **Tiendas revisadas:** 31 tiendas oficiales con listado público (las de la expansión anterior y 14 nuevas: Afnan, Mizensir, Clean, Atelier des Ors, The Different Company, Goldfield & Banks, Snif, Maison Matine, Ellis Brooklyn, Orto Parisi, Essential Parfums, Henry Rose, Sniff London, Maison Louis Marie).
- **Añadidos:** 52 perfumes (17 Xerjoff, sobre todo de la línea Casamorati; 14 Snif; 7 Amouage; 4 Ellis Brooklyn; 3 Essential Parfums; 2 The Different Company; 2 Imaginary Authors; 1 Mizensir; 1 Afnan; 1 Floraïku).
- **Enriquecidos:** 95 fichas. Se ha rellenado el género vacío de 85 fichas de Xerjoff, se han añadido 4 pirámides oficiales y se ha añadido la fuente a 9 fichas que no tenían ninguna.
- **Regla nueva del enriquecimiento:** si una ficha ya cita la misma web oficial, solo se rellenan los campos vacíos (pirámide, género). Nunca se sobrescribe nada.
- **Descartado:** casi todo lo "nuevo" de estas tiendas eran velas, ambientadores, cuidado corporal, muestras, tamaños de viaje, recargas, sets o accesorios.
- **Lección:** casi ninguna de estas tiendas incluye la pirámide en el listado; está en la página de cada producto. El siguiente paso para las pirámides es leer esas páginas oficiales, de forma pausada.
- **Migración:** `supabase/migrations/20261218100000_catalogue_brand_expansion_2.sql`.

## Incidencias para revisión manual

- **Género cambiado según la tienda oficial:**
  - Parfums de Marly: Oajan, Galloway, Kalan y Carlisle (unisex → masculino).
  - Creed: Royal Oud (unisex → masculino) y Silver Mountain Water (masculino → unisex).
- **Pirámides reemplazadas por las oficiales:** Layton y Aventus.
- **Roja Elysium Pour Homme:** ya había un registro con concentración "other";
  no se ha añadido otro hasta saber cuál es la buena.
- **French Avenue / Fragrance World:** la tienda de French Avenue vende 134
  productos con el vendedor "Fragrance World". No se importan hasta aclarar a
  qué marca pertenecen.
- **Posible duplicado:** Maison Crivelli Absinthe Boréale (EDP y "other").
- **Flankers sin enlazar a su perfume base:**
  - Armaf: Hunter Intense, Eternia Man Limited Edition, Club de Nuit Urban Man Elixir, Oros Limited Edition.
  - Afnan 9 PM Elixir; Clean Skin Intense; Barakkat Rouge 540 Extrait (Fragrance World); Goldfield & Banks Silky Woods Elixir.
  - Khadlaj Infini Absolute; Rayhaan Imperia Intense y Nocturno Elixir; Swiss Arabian Edge Intense; Tom Ford Noir Extreme.
  - Chanel Coco Noir y Allure Homme Sport: probablemente **no** son flankers; dudosos.
- **Hermanos legítimos que la auditoría marca como parecidos:** Armaf SHK I–IV.
- **Perfumes existentes que ya no aparecen en las tiendas oficiales** (p. ej. Creed Bois du Portugal): posiblemente descatalogados. No se marcan así hasta confirmarlo.
- **Armaf:** la mayoría queda con concentración "other" porque la tienda no la indica.

## Marcas sin fuente oficial utilizable todavía

| Marca | Problema |
|---|---|
| Lattafa, Rasasi, Ajmal | La web oficial rechaza el acceso automático (403/406) |
| Mancera, Montale, Clive Christian, Byredo, Le Labo, Kilian, MFK, Acqua di Parma | No son tiendas Shopify; necesitan otra vía legítima |
| Dior, Chanel y otras marcas de diseñador | Webs grandes sin listado público; hay que revisarlas una a una |
| Jo Malone, Valentino, Louis Vuitton, Lorenzo Pazzaglia | Bloquean el acceso automático (documentado antes) |

Para estas marcas hay dos opciones legítimas: revisarlas a mano en la web
oficial, o usar un dataset con licencia (ninguno está configurado ahora mismo).

## Propuesta de ampliación del esquema (pendiente de aprobación)

**No se ha aplicado ningún cambio de esquema.** Esta es la propuesta para
cumplir del todo el encargo (procedencia por campo, estado comercial, licencias
de imagen):

| Cambio | Para qué | Implicaciones |
|---|---|---|
| Tabla `fragrance_sources` (perfume, url, tipo de fuente, fecha, campos que respalda, confianza) | Guardar varias fuentes por perfume y qué dato viene de cada una | Tabla nueva con RLS de solo lectura pública y escritura solo por migraciones. No rompe nada existente. |
| Columna `field_confidence` (jsonb: campo → nivel) | Confianza por campo (VERIFICADO/CONTRASTADO/PARCIAL/DESCONOCIDO) en vez de una sola por ficha | Hay que mantener `confidence` actual mientras tanto. El generador de SQL se amplía. |
| Columna `commercial_status` (actual, descatalogado, edición limitada, relanzado) | Sustituir el booleano `discontinued`, que no distingue ediciones limitadas | Hay que migrar los datos del booleano y actualizar filtros, tests y la ficha. Cambio con más impacto. |
| Columnas `collection` (línea) y `release_type` (original, flanker, colaboración, edición especial) | Agrupar líneas como "Les Exclusifs" o "Private Collection" | Nuevos filtros opcionales en la web. |
| Tabla `fragrance_aliases` | Nombres alternativos y antiguos para la búsqueda y la deduplicación | Hay que ampliar el índice de búsqueda. |
| Columnas `image_license` e `image_source_url` | Cumplir la regla de imágenes solo con licencia | Las imágenes actuales siguen igual; las nuevas exigirían licencia. |

Cuando lo apruebes, se hará en una migración separada, con tests pgTAP para la
seguridad (RLS) de cada tabla nueva.

## Peticiones de Leo para la próxima sesión (2026-12-06)

1. ✅ (hecho 2026-12-08) **Añadir la marca Gisada** (casa suiza; web oficial por confirmar, probablemente gisada.com). Es una marca nueva: hay que darla de alta en `data/catalog/brands.txt` y luego importar su catálogo desde la fuente oficial, con las mismas reglas.
2. ✅ (en curso, primer lote 2026-12-08) **Añadir más perfumes de mujer.** Dar prioridad a las líneas femeninas de las marcas con fuente oficial y a las grandes marcas de diseñador con perfumes femeninos populares, revisados a mano en su web oficial. Hoy hay pocos perfumes con género "femenino" en el catálogo.

## Siguiente lote (C)

- **Pirámides oficiales:** leer, de forma pausada, la página oficial de cada producto (donde las marcas ponen las notas) para las ~1.950 fichas sin notas que tienen enlace a su web oficial.
- **Revisar a mano:** Swiss Arabian, las ediciones de botella de Xerjoff y las marcas de diseñador grandes.
- **Marcas sin tienda pública:** necesitan revisión manual en la web oficial o un dataset con licencia.

## Expansión masiva + Layering (2026-12-08)

- **Total:** 2.664 → 3.496 perfumes en los ficheros (3.497 en la base local). +832.
- **Diseñador:** 283 → 973 (de ellos 242 en líneas privadas / lujo y 731 líneas principales).
- **Marcas:** 111 → 119 (nuevas: Moschino, Ferragamo, Coach, Mercedes-Benz, Bentley, Abercrombie & Fitch, Electimuss, Theodoros Kalotinis).
- **Líneas privadas clasificadas:** 273 perfumes con `brand_line_id` (Armani Privé, TF Private Blend, Dior La Collection Privée, Chanel Les Exclusifs, Hermessence, Guerlain L'Art et la Matière, Gucci Alchemist's Garden, Bvlgari Le Gemme, etc.).
- **Pendiente de verificar:** 363 perfumes con enlace oficial candidato sin comprobar; 2.938 con confianza media y 102 con confianza baja.
- **Migraciones nuevas:** `20261221100000_brand_lines`, `20261222100000`, `20261222110000`, `20261222120000` (catálogo) y `20261223100000_layerings`.
- **Layering:** tablas `layerings`, `layering_items`, `layering_likes`, `layering_saves` + RPC `save_layering`; páginas `/layering`, `/layering/new`, `/layering/[id]`, `/layering/[id]/edit`, pestaña de perfil y sección en la ficha del perfume.

## Gisada, Chloé, Ariana Grande y perfumes de mujer (2026-12-08, segunda tanda)

- **Migración:** `20261224100000_catalogue_gisada_chloe_feminine` (121 perfumes).
- **Gisada (nueva):** 19 perfumes de su tienda oficial (Prestige Line y Luxury Line). Género tomado de los datos de la propia tienda.
- **Chloé (nueva):** 44 perfumes leídos de chloe.com (incluida la colección Atelier des Fleurs, marcada como línea aparte y sin género porque la web no lo dice).
- **Ariana Grande (nueva):** 18 perfumes de su tienda oficial; sin género porque la tienda no lo indica.
- **Líneas femeninas de diseñador:** 40 versiones confirmadas en las webs oficiales (Gucci, Marc Jacobs, YSL, Givenchy, Narciso Rodriguez, Bvlgari, Mugler, Valentino, Prada, Carolina Herrera, Chanel, Armani).
- **Perfumes de mujer:** 540 → 601 en la base local. Total: 3.497 → 3.618. Marcas: 119 → 122.

## Lorenzo Pazzaglia (2026-12-12, petición de Leo)

- **Migraciones:** `20261227100000_catalogue_lorenzo_pazzaglia` (catálogo) y
  `20261227100100_fragrance_sources_lorenzo_pazzaglia` (fuentes verificadas).
- **Marca nueva:** "PAX by Lorenzo Pazzaglia", Italia, nicho, fundada en 2021 (según su web oficial).
- **37 perfumes:** todos los que vende la casa en lorenzopazzaglia.com (tienda WooCommerce,
  catálogo público leído en italiano e inglés; robots.txt lo permite). Se saltaron kits,
  cajas regalo, "Three little owls" (caja de tres 28 ml) y la tarjeta regalo.
- **Datos oficiales completos:** Extrait de Parfum (la web dice "His perfumes are intense Extrait
  de Parfum"), perfumista Lorenzo Pazzaglia, pirámide completa de salida/corazón/fondo en los 37,
  tamaños 28/50 ml, familia oficial cuando existe en nuestra lista y acordes a partir de la familia
  y las "notas prevalentes" oficiales. Enlace verificado a la página de producto de cada uno.
- **Errores de traducción corregidos con el original italiano:** "Cedro" = cidra (no cedro, que es
  "Legno di Cedro"), "Iso e Super" = Iso E Super, y Pax con salida/corazón cambiados en la web inglesa.
- **Vocabulario:** 53 notas nuevas reales (p. ej. cidra, algas, uva, vino, humo, guayaba, tinta,
  gasolina, vodka) y variantes nuevas en `import-shopify.mjs`.
- **Sin año ni género:** la web no los publica, así que se dejan vacíos.
