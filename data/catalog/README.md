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

## Importing from official brand stores (Shopify)

Many brands sell on Shopify, which publishes the store's own catalogue at
`<collection URL>/products.json`. That is the brand's official, public data.

```bash
curl -s "https://brand.example/collections/perfumes/products.json?limit=250" -o /tmp/brand.json
npm run catalog:shopify -- /tmp/brand.json --brand <slug> --source <collection URL> --conc auto
```

It prints candidate lines (stderr lists skipped products and unknown notes).
Review them, remove anything that already exists or is only packaging, paste
them into a `fragrances/*.txt` file, then generate a **new** migration:

```bash
npm run catalog:build -- supabase/migrations/<timestamp>_catalogue_<batch>.sql
```

Never overwrite a migration that has already been pushed. `catalog:check` also
lists possible duplicates (same house and concentration, names one letter apart)
for manual review; numbered siblings (Torino21 / Torino22) are not reported.

Do not use the importer (or any script) on sites that block automated access
or whose terms forbid reuse.

## Official sources ("Fuente")

Every fragrance can link to its page on the brand's own website. The research is
done by `scripts/catalog/sources.mjs` and tracked in `CATALOG_SOURCES_PROGRESS.md`.

```bash
npm run catalog:sources -- probe                 # check each brand site (brand-sites.json)
npm run catalog:sources -- research              # resumable; --brand <slug>, --refresh
npm run catalog:sources -- migrate --out supabase/migrations/<ts>_fragrance_sources_<batch>.sql
npm run catalog:sources -- report --md CATALOG_SOURCES_PROGRESS.md
```

- `sources/brand-sites.json`: the official site of each brand (only the brand's own
  site; never resellers, Fragrantica, Parfumo, Wikipedia…).
- `sources/sites.json`: last probe of each site (reachable, Shopify, robots.txt).
- `sources/state.json`: one result per fragrance slug (status, URL, candidate, note).
  Delete an entry (or use `--refresh`) to research it again.

A source is **verified** only when the product name read from the official page (or
the store's own product record) is the fragrance's exact name and the
concentration does not contradict it. Collection pages, gender-only differences
and unconfirmed concentrations are **pending**; nothing valid is **not found**.
The database keeps verified sources safe from catalogue imports (trigger
`fragrances_guard_source`), and admins review the rest at `/admin/sources`.
