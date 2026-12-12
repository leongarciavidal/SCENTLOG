# Contenido de demostración

SCENTLOG incluye un conjunto opcional de **cuentas de demostración** para que la
web no parezca vacía mientras llega la comunidad real. Son personas ficticias
escritas por el equipo de SCENTLOG. No son usuarios reales, nadie puede entrar
con ellas y se pueden retirar por completo con un solo script.

Hay dos tandas que se cargan una detrás de otra:

- **Primera tanda** (`supabase/demo/seed-demo.sql`): 16 cuentas escritas a mano.
- **Segunda tanda** (`supabase/demo/v2/*.sql`): 24 cuentas más, perfiles de gusto
  para las 40 y valoraciones generadas en la base de datos a partir de esos
  gustos, para que casi ningún perfume se quede sin actividad.

## Qué contiene (las dos tandas juntas)

Cifras medidas en local tras cargar todo (dic. 2026):

| Elemento                                  | Cantidad                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| Cuentas demo                              | 40 (33 en español, 7 en inglés)                                        |
| Entradas de colección                     | 9.096 (633 tengo, 94 terminado, 256 lista de deseos, el resto probado) |
| Valoraciones demo                         | 8.840 (de 0,5 a 5, media 3,45, desviación 0,77)                        |
| Perfumes con al menos una valoración demo | 3.554 de 3.655 (todos menos los de confianza baja)                     |
| Reseñas                                   | 336 (276 en español, 60 en inglés) sobre 291 perfumes                  |
| Listas públicas                           | 75 (de 5 a 13 perfumes; 577 entradas en total)                         |
| Favoritos (top cuatro)                    | 160                                                                    |
| Seguimientos / «me gusta» / comentarios   | 253 / 468 / 80, solo entre cuentas demo                                |
| Fechas                                    | del 3 de septiembre al 10 de diciembre de 2026                         |

Arquetipos: nicho, perfumería árabe, diseñador, clásicos y vintage, gourmand,
frescos y acuáticos, experimental, presupuesto ajustado, florales, flores
blancas, rosas, iris y empolvados, incienso, tabaco y ámbar, verdes, almizcles,
café, noche, principiante y regalos, Zara y gran consumo, y perfiles de Reino
Unido, Irlanda, Estados Unidos, México, Colombia, Perú y Argentina. Sin fotos.

### Cómo se escribieron las reseñas y listas

- Todas son textos originales. No se ha copiado nada de otras webs ni de
  reseñas de terceros.
- **Solo describen lo que el catálogo ya registra** del perfume: sus notas, sus
  acordes, su familia y su año. Las reseñas se escribieron sobre perfumes que
  tienen notas o acordes en la base de datos. El resto (si dura, si gusta, para
  qué ocasión) es opinión subjetiva de un personaje ficticio, nunca un dato.
- No mencionan precios concretos, perfumistas, compras verificadas ni hechos
  objetivos que el catálogo no tenga.
- Cada lista tiene un criterio que se cumple con los datos del catálogo (por
  ejemplo «todos tienen el acorde iris» o «todos se lanzaron antes de 1990»), y
  se comprobó perfume por perfume.

### Valoraciones generadas

La función `demo_fill_ratings()` (migración `20261229100000_demo_content_v2.sql`)
reparte valoraciones demo usando el perfil de gusto de cada cuenta
(`demo_personas`: segmentos, marcas y acordes que le gustan o no, sesgo y
actividad). Es determinista: repetirla no añade nada. Solo usa perfumes cuya
confianza no es baja, y garantiza al menos dos valoraciones demo por perfume.
La nota sale de la afinidad, una «calidad» fija por perfume y algo de ruido,
redondeada a medios puntos.

## Cómo se identifica

- **En la base de datos:** `profiles.is_demo = true`. Las cuentas de prueba del
  equipo se marcan con `profiles.is_test = true` (nunca las dos cosas). Los
  usuarios no pueden cambiar ninguna de las dos columnas.
- **Cuentas que no sirven para entrar:** email `@demo.scentlog.invalid` (dominio
  reservado, nunca recibe correo), sin contraseña y con bloqueo permanente.
- **En la web**, etiqueta visible **«Demo»** junto al nombre en perfil, reseñas,
  comentarios, listas, actividad, seguidores, Descubrir y portada.
- **Valoraciones separadas:** las valoraciones demo **no entran** en la media de
  la comunidad (`rating_avg`, `rating_count`, distribución), ni en los rankings,
  ni en «populares». Van a columnas propias (`demo_rating_avg`,
  `demo_rating_count`…) y la ficha del perfume las muestra en una línea aparte
  marcada «Demo». Las cuentas de prueba no cuentan en ningún sitio.
- **Descubrir:** si todavía no hay suficientes valoraciones reales, la sección de
  mejor valorados se sustituye por «Mejor valorados por las cuentas demo»,
  marcada como demo. Las «joyas ocultas» también son demo y lo dicen.
- **Notificaciones y actividad:** las cuentas demo no siguen, no dan «me gusta» y
  no comentan nada de usuarios reales, así que ningún usuario real recibe avisos
  de ellas.
- **Buscadores:** perfiles, reseñas y listas demo llevan `noindex`, no aparecen
  en `sitemap.xml`, y los datos estructurados para Google solo usan la media
  real.

## Ficheros

| Fichero                          | Para qué                                                                           |
| -------------------------------- | ---------------------------------------------------------------------------------- |
| `data/demo/profiles-1.mjs`, `-2` | Primera tanda: perfiles, colecciones, reseñas y listas                             |
| `data/demo/social.mjs`           | Primera tanda: seguimientos, «me gusta» y comentarios                              |
| `data/demo/v2/personas-a…d.mjs`  | Segunda tanda: perfiles, gustos, reseñas, listas                                   |
| `data/demo/v2/tastes-v1.mjs`     | Perfil de gusto de las 16 cuentas de la primera tanda                              |
| `data/demo/v2/social.mjs`        | Segunda tanda: comentarios (seguimientos y «me gusta» se generan)                  |
| `scripts/demo/build-seed.mjs`    | Genera `seed-demo.sql`                                                             |
| `scripts/demo/build-seed-v2.mjs` | Genera `supabase/demo/v2/1…5-*.sql` (`--check-db` comprueba los perfumes en local) |
| `supabase/demo/remove-demo.sql`  | Retirada completa (las dos tandas)                                                 |
| `supabase/demo/audit.sql`        | Informe de cobertura (solo lectura)                                                |
| `/admin/demo` (en la web)        | Panel de cobertura, huecos y carga controlada de valoraciones                      |

Para cambiar algo: edita `data/demo/`, ejecuta los generadores y vuelve a
cargar. Los generadores se niegan a producir el SQL si encuentran un perfume
repetido, una reseña sin valoración, un favorito que no está en la colección,
una fecha incoherente, un acorde inexistente, etc.

## Garantías de la carga

- Solo crea cuentas demo y su contenido. **No modifica ni borra nada** de
  usuarios reales ni del catálogo.
- Cada fichero comprueba antes de escribir que los perfumes existen y que ningún
  usuario real tiene ya esos nombres de usuario; si algo falla, se cancela entero.
- Se puede ejecutar varias veces: no duplica nada (probado: repetir los seis
  ficheros deja todas las tablas igual).
- Los contadores los calculan los triggers de la base de datos.
- Durante la carga se activa la marca `scentlog.demo_seed`, que solo funciona
  para cuentas demo: mantiene las fechas históricas y evita llenar el feed de
  actividad con miles de valoraciones.

## Retirada

```sql
-- supabase/demo/remove-demo.sql
delete from auth.users u using public.profiles p
where p.id = u.id and p.is_demo and u.email like '%@demo.scentlog.invalid';
```

Borra las 40 cuentas demo y, en cascada, todo lo suyo. Los triggers recalculan
las medias y los contadores (las valoraciones de la cuenta se borran antes que
el perfil, para que los recuentos queden exactos). Las cuentas reales no se
tocan. Si un usuario real dio «me gusta» o comentó algo demo, ese «me gusta» o
comentario desaparece con ello.

## Producción

Orden, desde tu carpeta y con el proyecto enlazado:

1. La migración: `npx supabase db push --remote` (crea las columnas y funciones
   nuevas y recalcula las medias reales sin los votos demo).
2. La primera tanda, si no está ya cargada:
   `npx supabase db query --remote -f supabase/demo/seed-demo.sql`
3. La segunda tanda, en orden:

```bash
npx supabase db query --remote -f supabase/demo/v2/1-accounts.sql
```

```bash
npx supabase db query --remote -f supabase/demo/v2/2-reviews.sql
```

```bash
npx supabase db query --remote -f supabase/demo/v2/3-lists.sql
```

```bash
npx supabase db query --remote -f supabase/demo/v2/4-social.sql
```

```bash
npx supabase db query --remote -f supabase/demo/v2/5-ratings.sql
```

Opcional (necesita la migración `20261230100000`): valoraciones demo también para los
perfumes de baja fiabilidad, para que ninguno salga sin estrellas.

```bash
npx supabase db query --remote -f supabase/demo/v2/6-ratings-all.sql
```

4. Comprobar: `npx supabase db query --remote -f supabase/demo/audit.sql`

Para retirarlo todo:

```bash
npx supabase db query --remote -f supabase/demo/remove-demo.sql
```

No uses el SQL Editor del panel de Supabase para estos scripts: con textos tan
largos lo interpreta mal aunque el SQL sea correcto.

Riesgos a tener en cuenta:

- Si alguien pide restablecer la contraseña de una cuenta demo, Supabase intenta
  enviar el correo a una dirección `.invalid`, que rebota. No da acceso a nadie.
- Una cuenta de la primera tanda tiene un perfume de confianza baja en su
  colección (`swiss-arabian-layali-edp`); las valoraciones generadas nunca usan
  perfumes de confianza baja.
