# SCENTLOG catalogue data

The catalogue lives in these plain-text files and is turned into an idempotent SQL
migration by `scripts/catalog/build.mjs`.

```
families.txt          slug | English | Español
brands.txt            slug | name | country (ISO) | segment | founded | slug prefix
notes.txt             slug | English | Español
fragrances/*.txt      one fragrance per line (13 columns, see below)
```

## Fragrance lines

```
brand | name | conc | year | family | gender | perfumers | top | heart | base | accords | parent | flags
```

- **conc**: `edc`, `edt`, `edp`, `parfum`, `extrait`, or `other` when the concentration
  is not stated reliably.
- **gender**: `m`, `f`, `u` (unisex), as marketed by the brand. Empty = unknown.
- **perfumers / notes / accords**: comma-separated. Notes are slugs from `notes.txt`.
  Accords use the controlled vocabulary enforced by the database.
- **parent**: slug of the original fragrance for editions and flankers
  (Y EDP → Y EDT). EDT, EDP, Parfum and Elixir are always separate records.
- **flags** (`;`-separated): `slug=` override, `src=https://…` source checked,
  `verified=YYYY-MM-DD`, `conf=high|medium|low`, `sizes=50/100`,
  `discontinued` or `onsale`.
- Slugs are generated as `<brand prefix>-<name>-<conc>`.

## Rules

- **Empty means unknown.** Never fill a field to "complete" a record.
- Only add `src=` for a page that was actually consulted. Records without a source are
  shown on the site as editorial records with medium confidence.
- Bottle sizes owned by a user and the number of bottles are **not** catalogue data:
  they live in each user's diary entry.

## Workflow

```bash
npm run catalog:check   # validate: duplicates, unknown notes/brands/accords, columns
npm run catalog:build   # regenerate supabase/migrations/20261202110000_catalogue_expansion.sql
npm run db:push         # apply to the hosted project
```

The generated SQL upserts by slug, never deletes, never overwrites a stored fact with an
empty one and never touches images, descriptions or ratings, so it can be applied any
number of times. Once a version of the migration has been applied to the hosted project,
write later expansions to a **new** migration file (change the `--out` path in
`package.json`) so the database records the new version.
