# SCENTLOG — Hoja de ruta y checklist

Actualizada: 5 de diciembre de 2026.

Cómo leerla:

- **[ ]** pendiente · **[x]** hecho
- **(Tú)** lo haces tú (cuentas, claves, decisiones) · **(Claude)** lo hago yo
  en el código.
- Las fases van en orden de prioridad, pero se pueden solapar.

---

## ✅ Ya está hecho

- [x] Cuentas, inicio de sesión, perfiles con foto, ubicación y biografía
- [x] Catálogo de 529 perfumes reales y 83 marcas, con búsqueda y filtros
- [x] Colección, deseados, diario de uso, etiquetas y «Me gusta»
- [x] Reseñas, comentarios, seguidores y feed de actividad
- [x] Listas, página Descubrir y top 4 de favoritos
- [x] Perfil al estilo Letterboxd (escritorio y móvil) con medalla de Founder
- [x] Valoraciones de la comunidad de 0,5 a 5 ★, distribución y rankings
      bayesianos
- [x] Journal: páginas y panel de administración (sin fuentes activas todavía)
- [x] Seguridad (RLS), SEO, páginas legales, accesibilidad y tests automáticos
- [x] Publicado en https://www.scentlog.app

---

## Fase 1 — Preparar el lanzamiento público

Objetivo: que la web esté lista para que entre gente que no conoces.

- [x] **(Tú)** Comprar el dominio `scentlog.app`
- [x] **(Tú + Claude)** Conectar el dominio siguiendo [dominio.md](dominio.md)
      (el código ya está preparado: redirección, sitemap, canónicas)
- [ ] **(Tú)** Crear cuenta en Resend (emails), verificar el dominio y pegar la
      clave en Supabase → Authentication → SMTP (nunca en el chat)
- [ ] **(Claude)** Revisar las plantillas de email (confirmación, contraseña)
- [ ] **(Tú)** Rellenar en Vercel los datos legales: `NEXT_PUBLIC_LEGAL_OWNER`,
      `NEXT_PUBLIC_LEGAL_TAX_ID`, `NEXT_PUBLIC_LEGAL_ADDRESS`,
      `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_LEGAL_JURISDICTION`
- [ ] **(Tú)** Borrar en Vercel las variables de entorno que ya no se usan
      (te digo cuáles)
- [ ] **(Tú)** Activar copias de seguridad en Supabase (según tu plan)
- [ ] **(Tú)** Actualizar Supabase CLI a la última versión (`npm i -D supabase@latest`)
- [ ] **(Claude)** Repaso final en móvil: navegación, formularios, textos en
      los dos idiomas

## Fase 2 — Contenido y tu propio perfil

Objetivo: que la web no se vea vacía el primer día.

- [ ] **(Tú)** Darme el nombre exacto de **Snif «The Ideal Lover»** y
      **Perfumarte** para añadirlos a tu colección
- [ ] **(Tú)** Valorar con estrellas los perfumes de tu colección
- [ ] **(Tú)** Escribir 3–5 reseñas y crear 1–2 listas (dan vida a Descubrir)
- [ ] **(Claude)** Ampliar el catálogo con los perfumes que más se busquen
- [ ] **(Tú)** Conseguir permiso para usar fotos de frascos (marcas o
      fotógrafos) o hacer fotos propias; mientras, se usan portadas tipográficas

## Fase 3 — Primeros usuarios y comunidad

Objetivo: los primeros 50–100 usuarios reales.

- [ ] **(Tú)** Invitar a amigos y grupos de perfumería (Instagram, TikTok,
      foros, Discord)
- [ ] **(Claude)** Menú desplegable en el perfil del móvil, al estilo
      Letterboxd (en lugar de las pestañas que se deslizan)
- [x] **(Claude)** Notificaciones dentro de la web (te siguen, les gusta tu
      reseña o lista, comentan): campana en la cabecera y página
      `/notificaciones` (`/notifications`), sin cambios en la base de datos
- [ ] **(Claude)** Bienvenida para usuarios nuevos: valora tus primeros
      5 perfumes
- [ ] **(Claude)** Botones para compartir perfil, listas y reseñas con imagen
      de vista previa
- [ ] **(Tú)** Decidir con qué frecuencia mirar los reportes y moderar

## Fase 4 — Journal (noticias)

Objetivo: noticias legales y con el mínimo trabajo para ti.

- [ ] **(Claude)** Redactar los emails de permiso para las fuentes (Now Smell
      This, Kafkaesque, Perfumer & Flavorist, Premium Beauty News,
      GlobeNewswire)
- [ ] **(Tú)** Enviar los emails y guardar las respuestas
- [ ] **(Tú)** Decidir: ¿con IA (≈1 € al mes, Claude Haiku) o sin IA (0 €)?
- [ ] **(Claude)** Recogida automática cada 4 h con GitHub Actions (gratis),
      solo de las fuentes que digan «sí»
- [ ] **(Tú)** Pegar el `CRON_SECRET` en GitHub y Vercel (te explico dónde)
- [ ] **(Tú)** Mientras tanto, si quieres, publicar noticias escritas por ti
      desde `/admin/journal`

## Fase 5 — Monetización (cuando haya tráfico)

Objetivo: ingresos sin estropear la experiencia. Conviene empezar con unos
cuantos miles de visitas al mes.

- [ ] **(Tú)** Elegir el modelo: afiliados, publicidad, patrocinios o
      suscripción «Scentlog Plus»
- [ ] **(Tú)** Darse de alta en programas de afiliados de perfumerías
- [ ] **(Claude)** Enlaces de afiliado «Dónde comprar» en cada ficha,
      claramente marcados
- [ ] **(Claude)** Espacios publicitarios discretos (si se elige AdSense) y
      banner de cookies compatible
- [ ] **(Claude)** Scentlog Plus: estadísticas avanzadas, sin anuncios,
      insignia (requiere Stripe)
- [ ] **(Claude)** Panel de administración: usuarios, reportes, métricas

## Mantenimiento continuo

- [ ] **(Tú)** Permitir borrar `src/features/diary/components/FavoritesForm.tsx`
      (ya no se usa)
- [ ] **(Claude)** Revisar cada mes las dependencias y las actualizaciones de
      seguridad
- [ ] **(Claude)** Mantener los tests al día con cada cambio
- [ ] **(Tú)** Antes de cada publicación con cambios en la base de datos:
      `git pull` + `npx supabase db push --remote`, y después decir «publica»

---

## Próximo paso recomendado

1. Fase 1 → dominio + emails (es lo único que bloquea el lanzamiento).
2. Fase 2 → valorar tu colección y añadir los 2 perfumes que faltan.
3. Fase 3 → invitar a los primeros usuarios.
