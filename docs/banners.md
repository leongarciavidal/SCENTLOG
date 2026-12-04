# Banners de perfil

Cada persona puede poner una foto panorámica en la cabecera de su perfil, por
detrás de su foto de perfil.

## Cómo se usa

- En su propio perfil, el dueño ve un pequeño icono de cámara sobre el banner
  que lleva a **Ajustes → Editar perfil → Banner del perfil**. Los visitantes no
  ven ningún control.
- **Subir banner**: se elige una foto (JPG, PNG o WebP, hasta 8 MB). El
  navegador la reduce a un máximo de 2400×1600 px y la convierte a WebP (JPEG
  en Safari) antes de enviarla, sin perder calidad visible.
- **Vista previa y encuadre**: antes de guardar se ve cómo queda en escritorio
  (3:1) y en móvil (5:2). Se arrastra la imagen, o se mueve con las flechas
  del teclado, para elegir qué parte se ve. **Centrar** vuelve al centro.
- **Ajustar encuadre**: cambia la parte visible de un banner ya guardado sin
  volver a subirlo.
- **Cambiar imagen** sustituye el banner; el archivo anterior se borra.
- **Quitar banner** vuelve a la cabecera predeterminada (una franja en un tono
  de la paleta de SCENTLOG) y borra el archivo.

## Cómo funciona por dentro

- Supabase Storage, bucket público `profile-banners`, carpeta
  `<id del usuario>/`. Cada persona solo puede subir, ver la lista y borrar
  archivos de su propia carpeta (políticas RLS).
- La tabla `profiles` guarda solo la **ruta** del archivo (`banner_path`) y el
  encuadre (`banner_position_x`, `banner_position_y`, de 0 a 100). La base de
  datos exige que la ruta esté dentro de la carpeta del propio usuario, así
  que un banner nunca puede apuntar a una imagen de fuera.
- El servidor comprueba el tipo real del archivo por sus primeros bytes, no
  por lo que diga el navegador, y acepta como máximo 3,5 MB ya reducido.
- En el perfil, la imagen pasa por el optimizador de Next.js: cada pantalla
  descarga solo el tamaño que necesita.
- Al borrar la cuenta también se borran sus banners, y la exportación de datos
  incluye la ruta del banner.

Migración: `supabase/migrations/20261215100000_profile_banners.sql`.
Tests: `supabase/tests/database/17_profile_banners.test.sql` y
`e2e/profile.spec.ts`.
