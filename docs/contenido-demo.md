# Contenido de demostración

SCENTLOG incluye un conjunto opcional de **cuentas de demostración** para que la
web no parezca vacía mientras llega la comunidad real. Son personas ficticias
escritas por el equipo de SCENTLOG. No son usuarios reales, nadie puede entrar
con ellas y se pueden retirar por completo con un solo script.

## Qué contiene

| Elemento                                     | Cantidad                                |
| -------------------------------------------- | --------------------------------------- |
| Cuentas demo                                 | 16 (13 en español, 3 en inglés)         |
| Entradas de colección                        | 352 (entre 17 y 26 perfumes por cuenta) |
| Valoraciones                                 | 303 (de 0,5 a 5 estrellas, media 3,65)  |
| Reseñas                                      | 139 (112 en español, 27 en inglés)      |
| Listas públicas                              | 27 (de 5 a 11 perfumes cada una)        |
| Favoritos (top cuatro)                       | 64                                      |
| Seguimientos / «me gusta» / comentarios      | 57 / 66 / 12, solo entre cuentas demo   |
| Perfumes distintos del catálogo que aparecen | 256                                     |

Los perfiles cubren gustos distintos: nicho, perfumería árabe, diseñador,
cítricos y frescos, gourmands, clásicos, presupuesto ajustado, vetiver y verdes,
florales, unisex/piel, muestras, ámbar, cuero y humo, principiante, oficina y
clima cálido. Todas las reseñas son textos originales; no se ha copiado nada de
otras webs y no se atribuyen a personas reales. No tienen foto (no hay imágenes
con licencia) ni banner.

Fechas: entre el 24 de noviembre y el 4 de diciembre de 2026.

## Cómo se identifica

- **En la base de datos:** `profiles.is_demo = true` (migración
  `20261216100000_demo_accounts.sql`). Los usuarios no pueden activarlo ni
  quitarlo: la columna no se puede modificar desde la app (lo comprueba
  `supabase/tests/database/18_demo_accounts.test.sql`).
- **Cuentas que no sirven para entrar:** email en el dominio reservado
  `@demo.scentlog.invalid` (RFC 6761, nunca recibe correo), sin contraseña y con
  bloqueo permanente (`banned_until = 2999-12-31`). Aunque alguien consiguiera un
  enlace de acceso, Supabase lo rechaza («User is banned»).
- **En la web**, etiqueta visible **«Demo»** (con explicación al pasar el ratón y
  para lectores de pantalla) junto al nombre en: perfil, reseñas, comentarios,
  listas, actividad, seguidores y portada. El perfil muestra además el aviso
  «Cuenta de demostración: su contenido es de ejemplo y no corresponde a una
  persona real».
- **Valoraciones:** si la nota de un perfume incluye votos demo, se indica
  «Incluye valoraciones de cuentas de demostración». En Rankings aparece la misma
  nota mientras exista contenido demo.
- **Buscadores:** perfiles, reseñas y listas demo llevan `noindex`, no aparecen
  en `sitemap.xml`, y la puntuación de un perfume con votos demo no se envía a
  Google en los datos estructurados.

## Ficheros

| Fichero                          | Para qué                                               |
| -------------------------------- | ------------------------------------------------------ |
| `data/demo/profiles-1.mjs`, `-2` | Perfiles, colecciones, reseñas y listas (texto fuente) |
| `data/demo/social.mjs`           | Seguimientos, «me gusta» y comentarios entre cuentas   |
| `scripts/demo/build-seed.mjs`    | Valida los datos y genera el SQL                       |
| `supabase/demo/seed-demo.sql`    | Carga (generado; no editar a mano)                     |
| `supabase/demo/remove-demo.sql`  | Retirada completa                                      |

Para cambiar algo: edita `data/demo/`, ejecuta `node scripts/demo/build-seed.mjs`
y vuelve a cargar. El generador se niega a producir el SQL si encuentra un
perfume repetido, una reseña sin valoración, una fecha incoherente, etc.

## Garantías de la carga

- Solo crea cuentas demo y su contenido. **No modifica ni borra nada** de usuarios
  reales ni del catálogo.
- Antes de escribir nada comprueba que todos los perfumes existen en el catálogo y
  que ningún usuario real tiene ya uno de esos nombres de usuario; si falla algo,
  se cancela entera (es una transacción).
- Se puede ejecutar varias veces: no duplica nada (identificadores fijos y
  `on conflict do nothing`).
- **Los contadores no se tocan a mano**: medias, número de valoraciones,
  reseñas, «me gusta», etc. los calculan los triggers de la base de datos a partir
  de los registros reales, igual que con cualquier usuario.
- Las cuentas demo no siguen, no dan «me gusta» y no comentan nada de usuarios
  reales.
- RLS y las restricciones no cambian.

## Retirada

```sql
-- supabase/demo/remove-demo.sql
delete from auth.users u using public.profiles p
where p.id = u.id and p.is_demo and u.email like '%@demo.scentlog.invalid';
```

Borra las cuentas demo y, en cascada, todo lo suyo. Los triggers recalculan las
medias y los contadores. Las cuentas reales no se tocan. Si un usuario real dio
«me gusta» o comentó una reseña o lista demo, ese «me gusta» o comentario
desaparece con ella. Probado: tras retirar, todos los contadores vuelven
exactamente a su valor anterior.

En cuanto no queden cuentas demo, las etiquetas y avisos desaparecen solos (como
mucho cinco minutos de caché).

## Producción

Desde tu carpeta, con el proyecto ya enlazado (lo mismo que usas para
`db push`):

```bash
npx supabase db query --remote -f supabase/demo/seed-demo.sql
```

Para retirarlo:

```bash
npx supabase db query --remote -f supabase/demo/remove-demo.sql
```

Pide confirmación antes de tocar la base de datos de producción (responde que
sí). Cada script es un único bloque: o se aplica entero o no se aplica nada.

No uses el SQL Editor del panel de Supabase para el script de carga: con un
texto tan largo, el editor lo interpreta mal (da errores como
`relation "dessert" does not exist`) aunque el SQL sea correcto.

Riesgos a tener en cuenta:

- Si alguien pide restablecer la contraseña de una cuenta demo, Supabase intenta
  enviar el correo a una dirección `.invalid`, que rebota. No da acceso a nadie.
- El contenido demo cuenta en los rankings y en «populares» mientras exista. Por
  eso se indica en la propia página.
