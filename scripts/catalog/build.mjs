#!/usr/bin/env node
/**
 * SCENTLOG catalogue builder.
 *
 * Reads the human-editable catalogue in data/catalog/ and writes ONE
 * idempotent SQL migration that upserts brands, perfumers, notes,
 * fragrances, editions, perfumer credits and note pyramids.
 *
 *   node scripts/catalog/build.mjs                 → validate + print stats
 *   node scripts/catalog/build.mjs --out <file>    → also write the migration
 *   … --out <file> --only 70-,71-                    → batch: the migration only
 *       upserts the fragrances of the files whose names start with those
 *       prefixes (brands, lines, notes and perfumers are always included).
 *       Every write is recorded in data/catalog/imports.json.
 *
 * Idempotency rules (safe to run any number of times):
 *   - every row is keyed by its slug; existing rows are never deleted;
 *   - known facts overwrite older values, unknown facts (empty fields) never
 *     erase what is already stored;
 *   - images, descriptions, ratings and counters are never touched.
 *
 * File formats: see data/catalog/README.md.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DATA = path.join(ROOT, "data/catalog");

const CONCENTRATIONS = new Set(["edc", "edt", "edp", "parfum", "extrait", "other"]);
const GENDERS = { m: "masculine", f: "feminine", u: "unisex", "": null };
const SEGMENTS = new Set(["designer", "niche", "middle_eastern", "mass"]);
const CONFIDENCE = new Set(["high", "medium", "low"]);
const ACCORDS = new Set(
  (
    "amber animalic aquatic aromatic balsamic citrus coconut coffee earthy floral fresh " +
    "fresh-spicy fruity gourmand green honey iris lavender leather marine musky oud powdery " +
    "rose smoky sweet tobacco tropical vanilla warm-spicy white-floral woody"
  ).split(" "),
);

const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);

export function slugify(value) {
  return value
    .replace(/[øØ]/g, "o")
    .replace(/[æÆ]/g, "ae")
    .replace(/[œŒ]/g, "oe")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Reads a pipe-separated file, skipping blank lines and # comments. */
function readRows(file) {
  return fs
    .readFileSync(file, "utf8")
    .split("\n")
    .map((line, index) => ({ line: line.trim(), where: `${path.basename(file)}:${index + 1}` }))
    .filter(({ line }) => line && !line.startsWith("#"))
    .map(({ line, where }) => ({ cells: line.split("|").map((c) => c.trim()), where }));
}

const list = (cell) =>
  (cell ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

// ---------------------------------------------------------------------------
// Load
// ---------------------------------------------------------------------------
const families = new Map();
for (const { cells, where } of readRows(path.join(DATA, "families.txt"))) {
  const [slug, en, es] = cells;
  if (families.has(slug)) fail(where, `duplicate family ${slug}`);
  families.set(slug, { slug, en, es });
}

const brands = new Map();
const brandNames = new Map();
for (const { cells, where } of readRows(path.join(DATA, "brands.txt"))) {
  const [slug, name, country, segment, founded, prefix] = cells;
  if (slug !== slugify(slug)) fail(where, `bad brand slug ${slug}`);
  if (brands.has(slug)) fail(where, `duplicate brand slug ${slug}`);
  const key = slugify(name);
  if (brandNames.has(key)) fail(where, `brand name duplicates ${brandNames.get(key)}`);
  brandNames.set(key, slug);
  if (!SEGMENTS.has(segment)) fail(where, `bad segment ${segment}`);
  if (country && !/^[A-Z]{2}$/.test(country)) fail(where, `bad country ${country}`);
  brands.set(slug, {
    slug,
    name,
    country: country || null,
    segment,
    founded: founded ? Number(founded) : null,
    prefix: prefix || slug,
    used: 0,
  });
}

const notes = new Map();
for (const { cells, where } of readRows(path.join(DATA, "notes.txt"))) {
  const [slug, en, es] = cells;
  if (slug !== slugify(slug)) fail(where, `bad note slug ${slug}`);
  if (notes.has(slug)) fail(where, `duplicate note ${slug}`);
  if (!en || !es) fail(where, `note ${slug} needs English and Spanish names`);
  notes.set(slug, { slug, en, es });
}

// House collections: slug | brand | name | tier (main | private)
const lines = new Map();
for (const { cells, where } of readRows(path.join(DATA, "lines.txt"))) {
  const [slug, brandSlug, name, tier] = cells;
  if (slug !== slugify(slug)) fail(where, `bad line slug ${slug}`);
  if (lines.has(slug)) fail(where, `duplicate line ${slug}`);
  if (!brands.has(brandSlug)) fail(where, `unknown brand ${brandSlug}`);
  if (!name) fail(where, "line needs a name");
  if (!["main", "private"].includes(tier)) fail(where, `bad tier ${tier}`);
  lines.set(slug, { slug, brand: brandSlug, name, tier, used: 0 });
}

const perfumers = new Map();
const fragrances = [];
const slugs = new Map();
const editions = new Map();

const fragranceFiles = fs
  .readdirSync(path.join(DATA, "fragrances"))
  .filter((f) => f.endsWith(".txt"))
  .sort();

for (const file of fragranceFiles) {
  for (const { cells, where } of readRows(path.join(DATA, "fragrances", file))) {
    if (cells.length !== 13) {
      fail(where, `expected 13 columns, got ${cells.length}`);
      continue;
    }
    const [
      brandSlug,
      name,
      conc,
      year,
      family,
      gender,
      perf,
      top,
      heart,
      base,
      acc,
      parent,
      extra,
    ] = cells;
    const brand = brands.get(brandSlug);
    if (!brand) fail(where, `unknown brand ${brandSlug}`);
    if (!name) fail(where, "missing name");
    if (!CONCENTRATIONS.has(conc)) fail(where, `bad concentration ${conc}`);
    if (year && !/^(1[7-9]|20)\d\d$/.test(year)) fail(where, `bad year ${year}`);
    if (family && !families.has(family)) fail(where, `unknown family ${family}`);
    if (!(gender in GENDERS)) fail(where, `bad gender ${gender}`);

    const flags = Object.fromEntries(
      list(extra.replace(/;/g, ",")).map((kv) => {
        const at = kv.indexOf("=");
        return at === -1 ? [kv, "true"] : [kv.slice(0, at), kv.slice(at + 1)];
      }),
    );
    // Sizes use "/" inside the flag ("sizes=50/100") because "," separates flags.
    const sizes = flags.sizes ? flags.sizes.split("/").map(Number) : [];
    if (sizes.some((s) => !Number.isInteger(s) || s <= 0 || s > 2000)) fail(where, "bad sizes");

    const slug = flags.slug || `${brand?.prefix}-${slugify(name)}-${conc}`;
    if (slug !== slugify(slug)) fail(where, `bad slug ${slug}`);
    if (slugs.has(slug)) fail(where, `duplicate slug ${slug} (first at ${slugs.get(slug)})`);
    slugs.set(slug, where);

    const editionKey = `${brandSlug}|${slugify(name)}|${conc}|${year}`;
    if (editions.has(editionKey))
      fail(where, `duplicate edition (first at ${editions.get(editionKey)})`);
    editions.set(editionKey, where);

    const accords = list(acc);
    for (const a of accords) if (!ACCORDS.has(a)) fail(where, `unknown accord ${a}`);
    if (accords.length > 8) fail(where, "more than 8 accords");

    const pyramid = [];
    for (const [layer, cell] of [
      ["top", top],
      ["heart", heart],
      ["base", base],
    ]) {
      const seen = new Set();
      list(cell).forEach((note, i) => {
        if (!notes.has(note)) fail(where, `unknown note ${note}`);
        if (seen.has(note)) fail(where, `note ${note} repeated in ${layer}`);
        seen.add(note);
        pyramid.push({ note, layer, position: i + 1 });
      });
    }

    const credits = list(perf).map((personName) => {
      const pslug = slugify(personName);
      const known = perfumers.get(pslug);
      if (known && known.name !== personName)
        fail(where, `perfumer "${personName}" conflicts with "${known.name}"`);
      perfumers.set(pslug, { slug: pslug, name: personName });
      return pslug;
    });

    const line = flags.line ?? null;
    if (line) {
      const l = lines.get(line);
      if (!l) fail(where, `unknown line ${line}`);
      else if (l.brand !== brandSlug) fail(where, `line ${line} belongs to ${l.brand}`);
      else l.used += 1;
    }
    // cand=: the brand's official page for this fragrance, found through a search
    // engine's index (the site blocks automated reading). Stored as a source
    // candidate for review in /admin/sources, never shown as a verified source.
    const candidate = flags.cand ?? null;
    if (candidate && !candidate.startsWith("https://")) fail(where, "cand must be an https URL");

    const source = flags.src ?? null;
    if (source && !source.startsWith("https://")) fail(where, "src must be an https URL");
    const confidence = flags.conf ?? (source ? "high" : "medium");
    if (!CONFIDENCE.has(confidence)) fail(where, `bad confidence ${confidence}`);
    if (flags.verified && !/^\d{4}-\d\d-\d\d$/.test(flags.verified)) fail(where, "bad date");

    if (brand) brand.used += 1;
    fragrances.push({
      where,
      slug,
      brand: brandSlug,
      name,
      conc,
      year: year ? Number(year) : null,
      family: family || null,
      gender: GENDERS[gender] ?? null,
      accords,
      sizes,
      discontinued: flags.discontinued === "true" ? true : flags.onsale === "true" ? false : null,
      dataSource: source ? "verified" : "editorial",
      source,
      verifiedOn: flags.verified ?? null,
      confidence,
      parent: parent || null,
      file,
      line,
      candidate,
      credits,
      pyramid,
      // "pyramid=official": the pyramid comes from the brand and replaces an
      // earlier unsourced one (otherwise notes are only ever added).
      replacePyramid: flags.pyramid === "official",
    });
    if (flags.pyramid && flags.pyramid !== "official")
      fail(where, `bad pyramid flag ${flags.pyramid}`);
    if (flags.pyramid === "official" && (!source || pyramid.length === 0))
      fail(where, "pyramid=official needs src= and a pyramid");
  }
}

for (const f of fragrances) {
  if (f.parent && !slugs.has(f.parent)) fail(f.where, `unknown parent ${f.parent}`);
  if (f.parent === f.slug) fail(f.where, "fragrance cannot be its own parent");
}

if (errors.length > 0) {
  console.error(`✗ ${errors.length} problem(s) in the catalogue:\n  ${errors.join("\n  ")}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------
const bySegment = {};
for (const f of fragrances) {
  const seg = brands.get(f.brand).segment;
  bySegment[seg] = (bySegment[seg] ?? 0) + 1;
}
const stats = {
  fragrances: fragrances.length,
  brands: [...brands.values()].filter((b) => b.used > 0).length,
  perfumers: perfumers.size,
  notes: notes.size,
  bySegment,
  withYear: fragrances.filter((f) => f.year).length,
  withFamily: fragrances.filter((f) => f.family).length,
  withGender: fragrances.filter((f) => f.gender).length,
  withPyramid: fragrances.filter((f) => f.pyramid.length > 0).length,
  withPerfumer: fragrances.filter((f) => f.credits.length > 0).length,
  withAccords: fragrances.filter((f) => f.accords.length > 0).length,
  verified: fragrances.filter((f) => f.source).length,
};
console.log(JSON.stringify(stats, null, 2));

// ---------------------------------------------------------------------------
// SQL
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Possible duplicates (warnings, for manual review — never merged automatically)
// Same house + same concentration + names that differ only by a typo or
// punctuation/accents ("Lattafa Asad" vs "Lattafa Asaad"). Different
// concentrations of one name are separate products and are not reported.
// ---------------------------------------------------------------------------
function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, last + (a[i - 1] === b[j - 1] ? 0 : 1));
      last = tmp;
    }
  }
  return prev[b.length];
}
const reviewList = [];
const byHouse = new Map();
for (const f of fragrances) {
  const key = `${f.brand}|${f.conc}`;
  const name = slugify(f.name).replace(/-/g, "");
  for (const other of byHouse.get(key) ?? []) {
    // Numbered siblings (Torino21 / Torino22, Cruz del Sur I / II) are different products.
    const bare = (x) => x.replace(/\d+/g, "#").replace(/(i{1,3}|iv|v|vi{0,3}|x)$/, "#");
    const numbered = bare(other.name) === bare(name);
    if (
      !numbered &&
      other.name !== name &&
      distance(other.name, name) <= 1 &&
      Math.min(name.length, other.name.length) > 4
    ) {
      reviewList.push(`${other.slug} ~ ${f.slug}`);
    }
  }
  byHouse.set(key, [...(byHouse.get(key) ?? []), { name, slug: f.slug }]);
}
// The same name stored once without a stated concentration ("other") and once
// with one is very likely the same product entered twice.
const byName = new Map();
for (const f of fragrances) {
  const key = `${f.brand}|${slugify(f.name)}`;
  byName.set(key, [...(byName.get(key) ?? []), f]);
}
for (const group of byName.values()) {
  const other = group.filter((f) => f.conc === "other");
  const stated = group.filter((f) => f.conc !== "other");
  for (const o of other)
    for (const s of stated)
      reviewList.push(`${o.slug} ~ ${s.slug} (concentration not stated vs ${s.conc})`);
}
if (reviewList.length) {
  console.warn(
    `Possible duplicates to review (${reviewList.length}):\n  ${reviewList.join("\n  ")}`,
  );
}

const outIndex = process.argv.indexOf("--out");
if (outIndex === -1) process.exit(0);
const outFile = path.resolve(ROOT, process.argv[outIndex + 1]);
const onlyIndex = process.argv.indexOf("--only");
const onlyPrefixes =
  onlyIndex === -1 ? null : process.argv[onlyIndex + 1].split(",").filter(Boolean);
const batch = onlyPrefixes
  ? fragrances.filter((f) => onlyPrefixes.some((p) => f.file.startsWith(p)))
  : fragrances;
if (onlyPrefixes && batch.length === 0) {
  console.error(`✗ --only ${onlyPrefixes.join(",")} matches no fragrance file`);
  process.exit(1);
}

const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const n = (v) => (v === null || v === undefined ? "null" : String(Number(v)));
const b = (v) => (v === null || v === undefined ? "null" : v ? "true" : "false");
const textArray = (a) => (a.length ? `array[${a.map(q).join(", ")}]::text[]` : "'{}'::text[]");
const intArray = (a) => (a.length ? `array[${a.join(", ")}]::smallint[]` : "'{}'::smallint[]");
const values = (rows) => rows.map((r) => `  (${r.join(", ")})`).join(",\n");

const sql = `-- =============================================================================
-- SCENTLOG catalogue — GENERATED FILE, do not edit by hand.
-- Source: data/catalog/ · Generator: scripts/catalog/build.mjs
-- ${batch.length} fragrances${onlyPrefixes ? ` (batch: ${onlyPrefixes.join(", ")})` : ""} · ${stats.brands} brands · ${stats.perfumers} perfumers · ${stats.notes} notes
--
-- Idempotent: rows are keyed by slug, nothing is deleted, empty facts never
-- overwrite stored ones, and images/descriptions/ratings are left untouched.
-- =============================================================================

insert into public.fragrance_families (slug, name_en, name_es) values
${values([...families.values()].map((f) => [q(f.slug), q(f.en), q(f.es)]))}
on conflict (slug) do nothing;

insert into public.brands (slug, name, country, founded_year, segment) values
${values([...brands.values()].map((x) => [q(x.slug), q(x.name), q(x.country), n(x.founded), q(x.segment)]))}
on conflict (slug) do update set
  segment      = excluded.segment,
  country      = coalesce(excluded.country, public.brands.country),
  founded_year = coalesce(excluded.founded_year, public.brands.founded_year);

insert into public.perfumers (slug, name) values
${values([...perfumers.values()].map((p) => [q(p.slug), q(p.name)]))}
on conflict (slug) do nothing;

insert into public.notes (slug, name_en, name_es) values
${values([...notes.values()].map((x) => [q(x.slug), q(x.en), q(x.es)]))}
on conflict (slug) do nothing;

insert into public.brand_lines (slug, brand_id, name, tier)
select x.slug, br.id, x.name, x.tier
from (values
${values([...lines.values()].map((l) => [q(l.slug), q(l.brand), q(l.name), q(l.tier)])) || "  (null, null, null, null)"}
) as x (slug, brand, name, tier)
join public.brands br on br.slug = x.brand
on conflict (slug) do update set name = excluded.name, tier = excluded.tier;

with f (slug, brand, name, concentration, release_year, family, gender, accords, sizes_ml,
        discontinued, data_source, source_url, verified_on, confidence) as (
  values
${values(
  batch.map((f) => [
    q(f.slug),
    q(f.brand),
    q(f.name),
    q(f.conc),
    `${n(f.year)}::smallint`,
    q(f.family),
    q(f.gender),
    textArray(f.accords),
    intArray(f.sizes),
    `${b(f.discontinued)}::boolean`,
    q(f.dataSource),
    q(f.source),
    `${q(f.verifiedOn)}::date`,
    q(f.confidence),
  ]),
)}
)
insert into public.fragrances
  (slug, brand_id, name, concentration, release_year, family_id, gender, accords, sizes_ml,
   discontinued, data_source, source_url, verified_on, confidence)
select f.slug, br.id, f.name, f.concentration::public.fragrance_concentration, f.release_year,
       fam.id, f.gender, f.accords, f.sizes_ml, f.discontinued, f.data_source, f.source_url,
       f.verified_on, f.confidence
from f
join public.brands br on br.slug = f.brand
left join public.fragrance_families fam on fam.slug = f.family
on conflict (slug) do update set
  release_year = coalesce(excluded.release_year, public.fragrances.release_year),
  family_id    = coalesce(excluded.family_id, public.fragrances.family_id),
  gender       = coalesce(excluded.gender, public.fragrances.gender),
  accords      = case when cardinality(excluded.accords) > 0
                      then excluded.accords else public.fragrances.accords end,
  sizes_ml     = case when cardinality(excluded.sizes_ml) > 0
                      then excluded.sizes_ml else public.fragrances.sizes_ml end,
  discontinued = coalesce(excluded.discontinued, public.fragrances.discontinued),
  -- A source verified by the sources research keeps its provenance.
  data_source  = case when public.fragrances.source_status = 'verified'
                      then public.fragrances.data_source else excluded.data_source end,
  source_url   = coalesce(excluded.source_url, public.fragrances.source_url),
  verified_on  = coalesce(excluded.verified_on, public.fragrances.verified_on),
  confidence   = case when public.fragrances.source_status = 'verified'
                      then public.fragrances.confidence else excluded.confidence end;

-- House collections (flag line=).
update public.fragrances fr
set brand_line_id = l.id
from (values
${values(batch.filter((f) => f.line).map((f) => [q(f.slug), q(f.line)])) || "  (null, null)"}
) as x (fragrance, line)
join public.brand_lines l on l.slug = x.line
where fr.slug = x.fragrance and fr.brand_line_id is distinct from l.id;

-- Official pages found through a search index wait for review (flag cand=).
update public.fragrances fr
set source_candidate_url = x.url
from (values
${values(batch.filter((f) => f.candidate).map((f) => [q(f.slug), q(f.candidate)])) || "  (null, null)"}
) as x (fragrance, url)
where fr.slug = x.fragrance
  and fr.source_candidate_url is null
  and fr.source_status is distinct from 'verified'
  and fr.source_url is distinct from x.url;

-- Editions and flankers point to their original.
update public.fragrances child
set parent_id = parent.id
from (values
${values(batch.filter((f) => f.parent).map((f) => [q(f.slug), q(f.parent)])) || "  (null, null)"}
) as x (child, parent)
join public.fragrances parent on parent.slug = x.parent
where child.slug = x.child and child.parent_id is distinct from parent.id;

insert into public.fragrance_perfumers (fragrance_id, perfumer_id)
select fr.id, p.id
from (values
${values(batch.flatMap((f) => f.credits.map((c) => [q(f.slug), q(c)]))) || "  (null, null)"}
) as x (fragrance, perfumer)
join public.fragrances fr on fr.slug = x.fragrance
join public.perfumers p on p.slug = x.perfumer
on conflict do nothing;

-- Official pyramids replace earlier unsourced ones (flag pyramid=official).
delete from public.fragrance_notes fn
using public.fragrances fr
where fn.fragrance_id = fr.id
  and fr.slug in (${
    batch
      .filter((f) => f.replacePyramid)
      .map((f) => q(f.slug))
      .join(", ") || "null"
  });

insert into public.fragrance_notes (fragrance_id, note_id, layer, position)
select fr.id, nt.id, x.layer::public.note_layer, x.pos
from (values
${
  values(batch.flatMap((f) => f.pyramid.map((p) => [q(f.slug), q(p.note), q(p.layer), n(p.position)]))) ||
  "  (null, null, null, null::smallint)"
}
) as x (fragrance, note, layer, pos)
join public.fragrances fr on fr.slug = x.fragrance
join public.notes nt on nt.slug = x.note
on conflict do nothing;
`;

fs.writeFileSync(outFile, sql);
console.log(`✓ wrote ${path.relative(ROOT, outFile)} (${batch.length} fragrances)`);

// Import log: which batch went into which migration, so an interrupted
// expansion can be resumed and nothing is imported twice by mistake.
const logFile = path.join(DATA, "imports.json");
const log = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, "utf8")) : [];
const migration = path.relative(ROOT, outFile);
const entry = {
  migration,
  date: new Date().toISOString().slice(0, 10),
  files: [...new Set(batch.map((f) => f.file))],
  fragrances: batch.length,
  withYear: batch.filter((f) => f.year).length,
  withGender: batch.filter((f) => f.gender).length,
  withSource: batch.filter((f) => f.source).length,
  withCandidate: batch.filter((f) => f.candidate).length,
  inPrivateLines: batch.filter((f) => f.line && lines.get(f.line).tier === "private").length,
};
const at = log.findIndex((e) => e.migration === migration);
if (at === -1) log.push(entry);
else log[at] = entry;
fs.writeFileSync(logFile, JSON.stringify(log, null, 2) + "\n");
