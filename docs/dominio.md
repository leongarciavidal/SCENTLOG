# Dominio propio de SCENTLOG

Guía para pasar de `https://scentlog-eta.vercel.app` a un dominio propio sin
perder usuarios, datos ni posicionamiento.

## Cómo está preparado el código

Toda la web obtiene su dirección de **una sola variable**: `NEXT_PUBLIC_SITE_URL`.
De ella salen:

- las URL canónicas, `hreflang`, Open Graph y Twitter Cards (`metadataBase`);
- `sitemap.xml` y `robots.txt`;
- los datos estructurados (Schema.org) de perfumes, marcas y noticias;
- los enlaces de los emails de confirmación y de recuperación de contraseña.

Además, cuando esa variable apunta a un dominio propio, cualquier visita de
producción a una dirección `*.vercel.app` recibe una **redirección permanente
(308)** al dominio propio, conservando la ruta, el idioma y los parámetros
(`next.config.ts`). Así Google solo indexa una versión de cada página. Las
versiones de prueba (preview) de Vercel y el desarrollo local no se redirigen,
y mientras la variable siga siendo una dirección `vercel.app` no se redirige
nada, así que no hay bucles posibles.

Los idiomas no cambian: `/es/…` y `/en/…` funcionan igual en el dominio nuevo.

## Disponibilidad comprobada (3 de diciembre de 2026)

Consultado directamente en los registros oficiales (RDAP):

| Dominio           | Estado                                        |
| ----------------- | --------------------------------------------- |
| `scentlog.app`    | **Libre**                                     |
| `getscentlog.com` | Libre                                         |
| `scentlogapp.com` | Libre                                         |
| `scentlog.club`   | Libre                                         |
| `scentlog.com`    | Ocupado (registrado en 2018, caduca dic 2027) |
| `scentlog.net`    | Ocupado                                       |
| `scentlog.io`     | Ocupado                                       |

La disponibilidad puede cambiar en cualquier momento. El precio exacto lo
muestra el registrador al comprar.

**Recomendación:** `scentlog.app`. Es el nombre exacto, corto y fácil de
escribir, y `.app` obliga a usar HTTPS, que la web ya cumple.

## Pasos manuales (los haces tú)

### 1. Comprar el dominio

La opción más sencilla es comprarlo en el mismo Vercel: en el panel,
**Domains → Buy**, buscas `scentlog.app` y compras. Así no tienes que tocar
DNS. Si prefieres otro registrador (Cloudflare, Namecheap, Porkbun…), también
sirve: sigue el paso 3.

### 2. Añadirlo al proyecto en Vercel

1. vercel.com → proyecto **scentlog** → **Settings** → **Domains**.
2. **Add Existing** (o, si lo compraste en Vercel, aparece para añadirlo) y
   escribe `scentlog.app`.
3. Vercel propondrá añadir también `www.scentlog.app`. Acepta.
4. Elige cuál es el principal y que el otro redirija a él (botón **Edit** del
   dominio → **Redirect to**). Vercel recomienda `www` como principal; ambas
   opciones funcionan con el código. Apunta cuál eliges: es la dirección que
   va en el paso 4.

### 3. DNS (solo si el dominio NO está comprado en Vercel)

En **Settings → Domains**, Vercel muestra los registros exactos para tu
proyecto. **Copia esos valores**, no los de otra guía (Vercel asigna valores
distintos a cada proyecto):

- Registro **A** con nombre `@` → el valor que muestra Vercel.
- Registro **CNAME** con nombre `www` → el valor que muestra Vercel.

En tu registrador, borra otros registros A o AAAA del dominio raíz. Espera a
que Vercel marque ambos dominios como **Valid Configuration**. El certificado
HTTPS se genera solo.

### 4. Cambiar la variable en Vercel

**Settings → Environment Variables** → `NEXT_PUBLIC_SITE_URL` (entorno
**Production**) → cambia el valor por el dominio principal, sin barra final:

```
https://www.scentlog.app
```

(o `https://scentlog.app` si elegiste el dominio sin `www`). Después ve a
**Deployments**, abre el último despliegue y pulsa **Redeploy**. Es necesario:
la variable se lee al construir la web.

### 5. Supabase (autenticación)

supabase.com → proyecto → **Authentication → URL Configuration**:

- **Site URL**: el dominio principal, p. ej. `https://www.scentlog.app`.
- **Redirect URLs**: añade `https://www.scentlog.app/**` y
  `https://scentlog.app/**`. Deja de momento `https://scentlog-eta.vercel.app/**`
  para que funcionen los enlaces de emails enviados antes del cambio.

No hay que tocar claves ni secretos.

### 6. Google Search Console

Añade el dominio nuevo como propiedad y envía
`https://www.scentlog.app/sitemap.xml` (con tu dominio principal).

## Qué notarán los usuarios

- Nada se pierde: cuentas, colecciones, reseñas y listas viven en Supabase.
- Las sesiones se guardan por dominio: quien tuviera la sesión abierta en
  `scentlog-eta.vercel.app` tendrá que iniciar sesión una vez en el dominio
  nuevo.
- Los enlaces antiguos (compartidos en redes, vídeos, etc.) siguen funcionando
  gracias a la redirección permanente.

## Comprobación final

Cuando hayas hecho los pasos 2–5, pide a Claude que lo compruebe. Revisará los
códigos HTTP, el certificado, las redirecciones (sin bucles), el sitemap, las
canónicas y el login en los dos idiomas.
