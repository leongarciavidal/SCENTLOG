# Listas para creadores de contenido

Diciembre de 2026. Rama `creator-lists`.

## Qué hace

- **Página pública de la lista** (`/es/lists/<id>`): portada, título,
  descripción, creador con avatar y enlace al perfil, fechas de creación y de
  última actualización, número de perfumes, perfumes en el orden del creador
  (con número si es una lista numerada), imagen de cada perfume cuando existe,
  **valoración del creador** y **nota del creador** por perfume.
- **Vídeo asociado (opcional)**: enlace, título y plataforma (YouTube, TikTok,
  Instagram u otra; se detecta sola). Solo se muestra un enlace: no se incrusta
  ni reproduce nada. El enlace abre en otra pestaña con
  `rel="noopener noreferrer nofollow ugc"`.
- **Compartir**: botón «Copiar enlace» con confirmación, y «Compartir» con el
  menú nativo del móvil cuando el dispositivo lo ofrece. El enlace es
  `https://<dominio>/lists/<id>` (sin idioma): cada visitante la ve en el suyo.
- **Vistas previas en redes** (WhatsApp, Discord, X, YouTube…): título, descripción,
  Open Graph y tarjeta de X. Imagen: la portada subida por el creador o, si no
  hay, una imagen tipográfica generada con el título, el creador, los primeros
  perfumes y los tonos de sus familias (`/api/og/lists/<id>`). Nunca se dibujan
  frascos.
- **Editor**: panel «Compartir» arriba, buscador, notas por perfume, reordenar,
  datos de la lista con el vídeo, portada y borrar.
- **Perfil**: las listas pasan a la columna principal (3 en escritorio, 2 en
  móvil) y, en tu propio perfil, aparece un acceso para crear la primera.

## Privacidad

- Las listas privadas siguen protegidas por las políticas RLS existentes: otras
  personas reciben un 404 y no aparecen en consultas públicas.
- La imagen de vista previa se genera con un cliente anónimo (sin cookies):
  solo dibuja listas públicas; para las privadas devuelve la imagen genérica.
- Las valoraciones del creador respetan las entradas privadas de su colección.

## Base de datos

Migración `20261213100000_list_video_links.sql`: añade tres columnas opcionales
a `lists` (`video_url`, `video_title`, `video_platform`) con validaciones (solo
enlaces http/https, plataformas conocidas, título sin enlace no permitido) y
permisos de escritura por columna para el dueño. No modifica datos existentes.

## Tests

- pgTAP `15_list_video_links.test.sql` (9 pruebas).
- e2e `lists.spec.ts`: nueva prueba de lista de creador (vídeo, enlace inseguro
  rechazado, notas, valoración, copiar enlace, enlace sin idioma, metadatos,
  imagen de vista previa, lista privada).
