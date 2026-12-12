# Auditoría de contenido — diciembre de 2026

Fase 1 del plan de contenido de comunidad. Cifras reales de la base de datos
**local** (mismo catálogo que producción, porque el catálogo llega por
migraciones) con el contenido demo anterior cargado, que es lo que hay en
producción si se ejecutó `supabase/demo/seed-demo.sql`.

Para obtener las mismas cifras de **producción** (solo lectura, no cambia nada):

```bash
npx supabase db query --remote -f supabase/demo/audit.sql
```

## Catálogo

| Métrica                                   | Valor |      % |
| ----------------------------------------- | ----: | -----: |
| Perfumes                                  | 3.655 |        |
| Marcas                                    |   123 |        |
| Con fuente oficial verificada             | 1.915 | 52,4 % |
| Con pirámide de notas                     |   358 |  9,8 % |
| Con acordes                               |   570 | 15,6 % |
| Con familia olfativa                      |   552 | 15,1 % |
| Con año de lanzamiento                    |   516 | 14,1 % |
| Con descripción                           |     0 |    0 % |

Por segmento: nicho 1.500 · diseñador 1.057 · árabe 735 · masivo 363.

**Hallazgo clave:** el 90 % del catálogo solo tiene nombre, marca y
concentración. Una reseña que describa el olor de esos perfumes tendría que
inventar notas, algo que no se puede hacer. Por eso las reseñas se escriben
solo para perfumes con notas o acordes en la base de datos y únicamente con esa
información; el resto recibe valoraciones (sin texto) solo si su identidad está
verificada.

## Comunidad (local, con la demo anterior)

| Métrica                                   | Valor |      % |
| ----------------------------------------- | ----: | -----: |
| Perfiles demo                             |    16 |        |
| Perfiles de prueba (tests e2e, local)     |   171 |        |
| Valoraciones demo                         |   303 |        |
| Perfumes con ≥1 valoración                |   224 |  6,1 % |
| Perfumes con media                        |   224 |  6,1 % |
| Reseñas demo                              |   139 |        |
| Perfumes con ≥1 reseña                    |   123 |  3,4 % |
| Listas públicas (todas demo)              |    27 |        |
| Perfumes en ≥1 lista pública              |   144 |  3,9 % |
| Seguimientos / likes reseñas / likes listas / comentarios | 62 / 46 / 23 / 15 | |
| Perfumes sin ninguna actividad            | 3.395 | 92,9 % |

En producción las cuentas de prueba no existen (solo se crean en local), así que
allí la actividad auténtica es la de los usuarios reales; el resto es demo.

## Discover y portada

| Sección                    | Fuente                              | Estado                                                   |
| -------------------------- | ----------------------------------- | -------------------------------------------------------- |
| Populares                  | `diary_count` (entradas de colección) | Con pocos datos cae al catálogo destacado              |
| Mejor valorados            | `fragrance_rankings('best')`        | Mezcla votos demo y reales (mal)                         |
| Últimas reseñas            | reseñas recientes                   | Casi todas demo, ya con etiqueta                         |
| Listas                     | listas populares                    | Todas demo, ya con etiqueta                              |
| Marcas                     | recuento de perfumes                | Bien (dato del catálogo)                                 |
| Perfiles, joyas ocultas, novedades | —                           | No existen                                               |

## Problemas de arquitectura

1. **Las valoraciones demo cuentan en la media real.** `rating_avg`,
   `rating_count`, la distribución, la media global C y los rankings incluyen
   votos demo (hoy solo se avisa con una nota). Requisito nuevo: separarlas.
2. **`diary_count` («populares») también suma entradas demo.**
3. **No hay forma explícita de marcar cuentas de prueba** en la base de datos;
   solo se distinguen por el dominio del email.
4. **El generador anterior no escala:** un único SQL, colecciones de 8–30
   perfumes escritas a mano, sin registro de cobertura ni forma de rellenar solo
   lo que falta.
5. **Cada valoración genera un evento de actividad** (trigger). Una carga de
   miles de valoraciones inundaría la actividad con eventos demo.
6. **Límites de velocidad** (`enforce_rate_limit`): solo se aplican a peticiones
   de usuarios con sesión, así que no bloquean los scripts, pero sí afectarían a
   una función de carga lanzada desde la web si las fechas no se fijan.
7. **Ficheros SQL grandes:** el editor SQL de Supabase falla con textos largos;
   hay que cargar por lotes con `supabase db query`.
8. **Catálogo incompleto** (ver arriba): limita qué perfumes pueden recibir
   reseñas con texto.

## Contenido auténtico vs sintético

- Auténtico: usuarios con `profiles.is_demo = false` (en producción).
- Demo: 16 cuentas `is_demo = true`, email `@demo.scentlog.invalid`, bloqueadas
  para iniciar sesión; todo su contenido se identifica por su autor.
- Pruebas: solo en local (`@example.com`, creadas por los tests e2e).
