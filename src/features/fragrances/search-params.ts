import { z } from "zod";

import {
  ACCORDS,
  CONCENTRATIONS,
  GENDERS,
  SEGMENT_FILTERS,
  SORT_OPTIONS,
} from "./catalogue-options";

// Plain values and helpers live in catalogue-options.ts so client components can use
// them without bundling zod; they are re-exported here for server code.
export * from "./catalogue-options";

const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(120);

/** Values that are invalid are simply ignored rather than causing an error page. */
const catalogueSchema = z.object({
  q: z.string().trim().max(100).catch(""),
  family: slug.optional().catch(undefined),
  brand: slug.optional().catch(undefined),
  /** A fragrance line: the original (by slug) and its editions and flankers. */
  line: slug.optional().catch(undefined),
  /** A house collection (brand_lines), e.g. dior-la-collection-privee. */
  collection: slug.optional().catch(undefined),
  note: slug.optional().catch(undefined),
  concentration: z.enum(CONCENTRATIONS).optional().catch(undefined),
  segment: z.enum(SEGMENT_FILTERS).optional().catch(undefined),
  accord: z.enum(ACCORDS).optional().catch(undefined),
  gender: z.enum(GENDERS).optional().catch(undefined),
  sort: z.enum(SORT_OPTIONS).catch("popular"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});

export type CatalogueParams = z.infer<typeof catalogueSchema>;

export function parseCatalogueParams(raw: Record<string, string | string[] | undefined>) {
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  return catalogueSchema.parse({
    q: first(raw.q) ?? "",
    family: first(raw.family) || undefined,
    brand: first(raw.brand) || undefined,
    line: first(raw.line) || undefined,
    collection: first(raw.collection) || undefined,
    note: first(raw.note) || undefined,
    concentration: first(raw.concentration) || undefined,
    segment: first(raw.segment) || undefined,
    accord: first(raw.accord) || undefined,
    gender: first(raw.gender) || undefined,
    sort: first(raw.sort) ?? "popular",
    page: first(raw.page) ?? 1,
  });
}

/** Builds a catalogue URL query string, dropping empty and default values. */
export function catalogueQuery(params: Partial<CatalogueParams>): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.family) search.set("family", params.family);
  if (params.brand) search.set("brand", params.brand);
  if (params.line) search.set("line", params.line);
  if (params.collection) search.set("collection", params.collection);
  if (params.note) search.set("note", params.note);
  if (params.concentration) search.set("concentration", params.concentration);
  if (params.segment) search.set("segment", params.segment);
  if (params.accord) search.set("accord", params.accord);
  if (params.gender) search.set("gender", params.gender);
  if (params.sort && params.sort !== "popular") search.set("sort", params.sort);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  const value = search.toString();
  return value ? `?${value}` : "";
}

/** Same normalisation as public.normalize_search() in the database. */
export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}
