# SCENTLOG — Expansión completa del catálogo por marcas

Documento de seguimiento. Se actualiza al final de cada lote.

- **Última actualización:** 2026-12-06 (lote A)
- **Inventario inicial:** `data/catalog/expansion/inventory-2026-12-06.json`
- **Inventario tras el lote A:** `data/catalog/expansion/inventory-after-batch-a.json`
- **Auditoría:** `node --env-file=.env.local scripts/catalog/audit.mjs --json <salida>`

## Resumen

| Métrica | Antes | Después del lote A |
|---|---:|---:|
| Perfumes | 1.658 | 2.216 |
| Sin notas | 1.536 | 1.903 |
| Con pirámide | 122 | 313 |
| Sin año | 1.281 | 1.839 |
| Sin perfumista | 1.483 | 2.041 |
| Sin concentración ("other") | 424 | 683 |
| Sin fuente | 493 | 462 |
| Sin descripción | 1.658 | 2.216 |
| Fichas completas | 75 | 76 |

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
| Afnan | 75 | — | 0 | 0 | 0 | 1 flanker(s) sin enlazar | — | Pendiente |
| Ajmal | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Al Haramain | 5 | — | 0 | 0 | 0 | — | — | Pendiente |
| Amouage | 60 | — | 0 | 0 | 0 | — | — | Pendiente |
| Antonio Banderas | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Armaf | 12 | 282 | 270 | 0 | 0 | La mayoría sin concentración en la fuente ("other"). 4 flankers sin enlazar a su perfume base. | armaf.com | Revisión manual necesaria |
| Atelier des Ors | 28 | — | 0 | 0 | 0 | — | — | Pendiente |
| Azzaro | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| BDK Parfums | 26 | — | 0 | 0 | 0 | — | — | Pendiente |
| Burberry | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Bvlgari | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Byredo | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Calvin Klein | 9 | — | 0 | 0 | 0 | — | — | Pendiente |
| Carner Barcelona | 37 | — | 0 | 0 | 0 | — | — | Pendiente |
| Carolina Herrera | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Chanel | 21 | — | 0 | 0 | 0 | 2 flanker(s) sin enlazar | — | Pendiente |
| Clean Beauty Collective | 36 | — | 0 | 0 | 0 | 1 flanker(s) sin enlazar | — | Pendiente |
| Clive Christian | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Creed | 14 | 34 | 20 | 12 | 0 | Género: Royal Oud u→m, Silver Mountain Water m→u. Pirámide de Aventus reemplazada por la oficial. | creedboutique.com | Revisión manual necesaria |
| D.S. & Durga | 29 | — | 0 | 0 | 0 | — | — | Pendiente |
| Davidoff | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Dior | 15 | — | 0 | 0 | 0 | — | — | Pendiente |
| Diptyque | 9 | 48 | 39 | 0 | 0 | Pirámides solo en prosa: no importadas. Ediciones de fiesta/formatos excluidos. | diptyqueparis.com | Revisión manual necesaria |
| Dolce & Gabbana | 9 | — | 0 | 0 | 0 | — | — | Pendiente |
| Ellis Brooklyn | 13 | — | 0 | 0 | 0 | — | — | Pendiente |
| Essential Parfums | 11 | — | 0 | 0 | 0 | — | — | Pendiente |
| Etat Libre d'Orange | 37 | — | 0 | 0 | 0 | — | — | Pendiente |
| Floraïku | 30 | — | 0 | 0 | 0 | — | — | Pendiente |
| Fragrance World | 2 | — | 0 | 0 | 0 | 1 flanker(s) sin enlazar | — | Pendiente |
| French Avenue | 4 | 12 | 8 | 0 | 0 | 134 productos vendidos como "Fragrance World" en la tienda de French Avenue: atribución de marca pendiente. | frenchavenue.com | Revisión manual necesaria |
| Frédéric Malle | 9 | — | 0 | 0 | 0 | — | — | Pendiente |
| Giorgio Armani | 13 | — | 0 | 0 | 0 | — | — | Pendiente |
| Givenchy | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Goldfield & Banks | 20 | — | 0 | 0 | 0 | 1 flanker(s) sin enlazar | — | Pendiente |
| Gucci | 5 | — | 0 | 0 | 0 | — | — | Pendiente |
| Guerlain | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Guess | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Halloween | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Henry Rose | 11 | — | 0 | 0 | 0 | — | — | Pendiente |
| Hermès | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Histoires de Parfums | 29 | — | 0 | 0 | 0 | — | — | Pendiente |
| Hugo Boss | 7 | — | 0 | 0 | 0 | — | — | Pendiente |
| Imaginary Authors | 27 | — | 0 | 0 | 0 | — | — | Pendiente |
| Initio Parfums Privés | 21 | — | 0 | 0 | 0 | — | — | Pendiente |
| Issey Miyake | 19 | — | 0 | 0 | 0 | — | — | Pendiente |
| Jean Paul Gaultier | 10 | — | 0 | 0 | 0 | — | — | Pendiente |
| Jimmy Choo | 2 | — | 0 | 0 | 0 | — | — | Pendiente |
| Jo Malone London | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Juliette Has a Gun | 30 | — | 0 | 0 | 0 | — | — | Pendiente |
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
| Maison Louis Marie | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Maison Margiela | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Maison Matine | 17 | — | 0 | 0 | 0 | — | — | Pendiente |
| Mancera | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Marc Jacobs | 2 | — | 0 | 0 | 0 | — | — | Pendiente |
| Marc-Antoine Barrois | 5 | 8 | 3 | 0 | 0 | — | marcantoinebarrois.com | Validando |
| Memo Paris | 40 | — | 0 | 0 | 0 | — | — | Pendiente |
| Mercadona | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Mizensir | 42 | — | 0 | 0 | 0 | — | — | Pendiente |
| Montale | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Montblanc | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Mugler | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Narciso Rodriguez | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Nasomatto | 4 | 12 | 8 | 4 | 0 | — | nasomatto.com | Validando |
| Nautica | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Nishane | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Ormonde Jayne | 29 | — | 0 | 0 | 0 | — | — | Pendiente |
| Orto Parisi | 13 | — | 0 | 0 | 0 | — | — | Pendiente |
| Parfums de Marly | 14 | 34 | 20 | 14 | 0 | Género u→m en Oajan, Galloway, Kalan, Carlisle (según tienda oficial). Pirámide de Layton reemplazada por la oficial. | parfums-de-marly.com | Revisión manual necesaria |
| Paris Corner | 101 | — | 0 | 0 | 0 | — | — | Pendiente |
| Police | 1 | — | 0 | 0 | 0 | — | — | Pendiente |
| Prada | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Rabanne | 11 | — | 0 | 0 | 0 | — | — | Pendiente |
| Ralph Lauren | 8 | — | 0 | 0 | 0 | — | — | Pendiente |
| Rasasi | 5 | — | 0 | 0 | 0 | — | — | Pendiente |
| Rayhaan | 45 | — | 0 | 0 | 0 | 2 flanker(s) sin enlazar | — | Pendiente |
| Riiffs | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Rochas | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Roja Parfums | 2 | 58 | 56 | 1 | 0 | Elysium Pour Homme: registro existente con concentración "other" pendiente de revisar. Ediciones Crystal/Harry Potter excluidas. | rojaparfums.com | Revisión manual necesaria |
| Snif | 19 | — | 0 | 0 | 0 | — | — | Pendiente |
| Sniff London | 11 | — | 0 | 0 | 0 | — | — | Pendiente |
| STR8 | 2 | — | 0 | 0 | 0 | — | — | Pendiente |
| Swiss Arabian | 21 | — | 0 | 0 | 0 | 1 flanker(s) sin enlazar | — | Pendiente |
| The Different Company | 23 | — | 0 | 0 | 0 | — | — | Pendiente |
| Tiziana Terenzi | 3 | — | 0 | 0 | 0 | — | — | Pendiente |
| Tom Ford | 17 | — | 0 | 0 | 0 | 1 flanker(s) sin enlazar | — | Pendiente |
| Tous | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Valentino | 5 | — | 0 | 0 | 0 | — | — | Pendiente |
| Versace | 9 | — | 0 | 0 | 0 | — | — | Pendiente |
| Viktor&Rolf | 4 | — | 0 | 0 | 0 | — | — | Pendiente |
| Vilhelm Parfumerie | 31 | — | 0 | 0 | 0 | — | — | Pendiente |
| Xerjoff | 128 | — | 0 | 0 | 0 | — | — | Pendiente |
| Yves Saint Laurent | 12 | — | 0 | 0 | 0 | — | — | Pendiente |
| Zara | 12 | — | 0 | 0 | 0 | — | — | Pendiente |
| Zimaya | 6 | — | 0 | 0 | 0 | — | — | Pendiente |
| Zoologist | 43 | — | 0 | 0 | 0 | — | — | Pendiente |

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

## Siguiente lote (B)

- Marcas restantes con tienda oficial que ofrezca catálogo público.
- Enriquecer con pirámides oficiales las fichas existentes de las marcas del lote A que aún no tienen fuente.
- Revisar a mano las marcas grandes de diseñador, empezando por las de más fichas sin notas.
