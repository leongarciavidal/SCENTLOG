# Catálogo ampliado y tu colección personal

## Qué hay ahora

- **528 perfumes reales** de **83 marcas**, clasificadas en diseñador, nicho, árabe y comercial.
- Cada perfume tiene marca, concentración, familia olfativa, acordes y, cuando se conoce con seguridad, año, perfumista, pirámide de notas y género comercial.
- Lo que no se conoce con seguridad **se queda vacío**. Nada se ha inventado para rellenar.
- Cada ficha indica de dónde salen sus datos:
  - **"Comprobado en …"**, con enlace a la fuente consultada y fecha. Tus perfumes están en este grupo.
  - **"Ficha editorial"**, para los datos de conocimiento general aún sin contrastar con una fuente concreta.
- La duración, la proyección y la estela salen de las reseñas de la comunidad, no del catálogo.

## Paso 1. Llevar el catálogo a la base de datos de producción

En la carpeta del proyecto, en tu ordenador:

```bash
git pull
```

```bash
npx supabase db push --remote
```

Verás que aplica dos migraciones: `catalogue_metadata` y `catalogue_expansion`. Puedes repetirlo sin miedo: no duplica nada ni borra nada.

## Paso 2. Importar tu colección

Tu colección está en `data/my-collection.json`. Para cargarla en tu perfil:

```bash
npm run collection:import
```

1. Te pide el **email** y la **contraseña** de tu cuenta de SCENTLOG. Escríbelos **en tu terminal**, nunca en un chat.
2. La contraseña no se ve mientras la escribes, solo se envía a tu proyecto de Supabase y no se guarda en ningún sitio.
3. El script entra **como tú**, con las mismas reglas de seguridad que la web: solo puede escribir en tu diario.
4. Si lo ejecutas otra vez, no duplica nada. Solo actualiza unidades y tamaños; tus puntuaciones y notas no se tocan.

Para ver qué haría sin cambiar nada:

```bash
npm run collection:import -- --dry-run
```

## Perfumes pendientes de identificar

Están en la sección `pending` de `data/my-collection.json` y **no se importan** hasta que se identifiquen. Cuando sepas cuál es cada uno, mueve la línea a `items` con el slug correcto, o pídemelo.

## Fotos de los frascos

Ninguna ficha tiene foto todavía; se muestra la etiqueta tipográfica de siempre. Las fotos oficiales tienen derechos de autor y no tenemos permiso para usarlas. Opciones legales:

1. **Tus propias fotos** de tus frascos, subidas como administrador desde la ficha del perfume (panel "Admin · Imagen").
2. **Programas de afiliados** (Awin, Notino, Douglas…): sus catálogos incluyen imágenes con licencia de uso. Requiere tener la web pública y darse de alta.
3. **Kits de prensa** de las marcas, con permiso expreso.
