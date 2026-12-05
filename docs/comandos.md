# Comandos útiles

Chuleta de los comandos que más se usan. Todos se ejecutan en la terminal de
Windows, uno detrás de otro.

## Entrar en la carpeta del proyecto

```bash
cd C:\Users\Leo\Documents\scentlog
```

## Traer los últimos cambios

```bash
git pull --no-edit origin main
```

## Aplicar cambios de base de datos (migraciones) en producción

```bash
npx supabase db push --remote
```

Responde **Y** cuando pregunte.

## Contenido de demostración

Cargar las cuentas demo en producción (16 perfiles, reseñas y listas):

```bash
npx supabase db query --remote -f supabase/demo/seed-demo.sql
```

**Retirar todo el contenido demo** (cuando haya comunidad real):

```bash
npx supabase db query --remote -f supabase/demo/remove-demo.sql
```

Los dos piden confirmación: responde que sí. Si todo va bien muestran `DO`.
Más detalles en [contenido-demo.md](contenido-demo.md).
