# Perfil de usuario (estilo Letterboxd)

## Qué hay

Todas las secciones comparten `src/app/[locale]/[username]/layout.tsx`: cabecera
(avatar, nombre, @usuario, bio, ubicación, fecha de alta, seguir/editar, menú «⋯»),
estadísticas reales y navegación secundaria.

| Pestaña   | Ruta                       | Contenido                                                          |
| --------- | -------------------------- | ------------------------------------------------------------------ |
| Resumen   | `/[usuario]`               | Top cuatro, añadidos recientes, reseñas, diario, listas, etiquetas |
| Actividad | `/activity`                | Eventos del usuario con filtros (`?type=`)                         |
| Colección | `/collection`              | Perfumes que tiene: búsqueda, familia, «este año», orden           |
| Diario    | `/diary`                   | Usos registrados por meses; editar/eliminar (dueño)                |
| Reseñas   | `/reviews`                 | Reseñas publicadas                                                 |
| Deseados  | `/wishlist`                | Lista de deseos; quitar (dueño)                                    |
| Listas    | `/lists`                   | Listas del usuario                                                 |
| Me gusta  | `/likes`                   | Perfumes, reseñas y listas que le gustan                           |
| Etiquetas | `/tags`, `/tags/[tag]`     | Etiquetas del diario y sus registros                               |
| Red       | `/followers`, `/following` | Seguidores y seguidos                                              |

**Colección ≠ diario.** La colección (`user_fragrances`) es lo que tienes o deseas. El
diario (`diary_logs`) guarda cada uso o prueba: fecha, valoración, comentario, contexto y
etiquetas. Se registra desde la ficha del perfume con «Registrar uso».

## Base de datos (migración `20261203100000_profile_evolution.sql`)

- `profiles.location`.
- `diary_logs`, con RLS (los privados solo los ve su dueño), permisos por columna,
  límite de frecuencia y validación de etiquetas y contexto.
- `fragrance_likes`.
- Nuevos tipos de actividad: `diary_log`, `fragrance_like`, `review_like`, `list_like` y
  `favorite`, generados por disparadores. Al deshacer la acción, el evento se borra.
- Pruebas: `supabase/tests/database/08_profile_evolution.test.sql`.

## Valoraciones (migración `20261204100000_rating_activity.sql`)

Cambiar o poner la nota de un perfume que ya está en la colección crea un evento
«valoró». Solo se guarda la última valoración de cada perfume, para no llenar el feed.
Las entradas privadas no generan eventos. Filtro: Actividad → Valoraciones.
Pruebas: `supabase/tests/database/09_rating_activity.test.sql`.

## Publicar

1. Llevar las migraciones a producción:

   ```bash
   npx supabase db push --remote
   ```

2. Desplegar el código: unir la rama con `main` y subirla.

## Pendiente o mejorable

- Las etiquetas existen solo en el diario, no en la colección ni en las reseñas.
- `FavoritesForm.tsx` ya no se usa (lo sustituye `FavoritesPicker.tsx`). Se puede borrar.
