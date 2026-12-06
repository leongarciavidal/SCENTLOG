#!/usr/bin/env node
// Catalogue audit: per-brand counts, incomplete records, possible duplicates and
// flankers without a parent. Reads only public catalogue tables (anon key), so
// it works against the local stack or the hosted project.
//
//   node --env-file=.env.local scripts/catalog/audit.mjs [--json out.json]
import { writeFileSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / _PUBLISHABLE_KEY missing");
const db = createClient(url, key, { auth: { persistSession: false } });

async function all(table, columns) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(columns).order(columns.split(",")[0].trim()).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

const [brands, fragrances, notes, perfumers] = await Promise.all([
  all("brands", "id, slug, name, segment, country, founded_year, website_url"),
  all(
    "fragrances",
    "id, slug, brand_id, name, concentration, release_year, family_id, parent_id, gender, accords, discontinued, source_url, verified_on, confidence, description_en, description_es, image_url",
  ),
  all("fragrance_notes", "fragrance_id, layer"),
  all("fragrance_perfumers", "fragrance_id"),
]);

const withNotes = new Set(notes.map((n) => n.fragrance_id));
const withPerfumer = new Set(perfumers.map((p) => p.fragrance_id));
const norm = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
// Words that mark an edition when they end a name (Sauvage Elixir → Sauvage).
const EDITION = /\s+(intense|intenso|elixir|absolu|absolute|extreme|extr[eê]me|sport|aqua|parfum|eau de parfum|eau de toilette|cologne|edp|edt|extrait|noir|night|nuit|le parfum|l'eau|leau|fraiche|fra[iî]che|legere|l[eé]g[eè]re|privee|priv[eé]e|limited edition)$/i;

const report = [];
for (const brand of brands) {
  const list = fragrances.filter((f) => f.brand_id === brand.id);
  const byName = new Map();
  for (const f of list) {
    const k = norm(f.name);
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(f);
  }
  const duplicates = [];
  for (const group of byName.values()) {
    if (group.length < 2) continue;
    const concs = group.map((f) => f.concentration);
    const sameConc = concs.length !== new Set(concs).size;
    const withOther = concs.includes("other") && concs.some((c) => c !== "other");
    if (sameConc || withOther)
      duplicates.push(group.map((f) => `${f.slug}${f.release_year ? ` (${f.release_year})` : ""}`).join(" ↔ "));
  }
  const orphanFlankers = [];
  for (const f of list) {
    if (f.parent_id) continue;
    const base = f.name.replace(EDITION, "");
    if (base !== f.name && byName.has(norm(base)))
      orphanFlankers.push(`${f.slug} → ${byName.get(norm(base))[0].slug}`);
  }
  const concInName = list
    .filter((f) => /\b(eau de (parfum|toilette)|edp|edt)\b/i.test(f.name))
    .map((f) => f.slug);
  report.push({
    slug: brand.slug,
    name: brand.name,
    segment: brand.segment,
    total: list.length,
    noNotes: list.filter((f) => !withNotes.has(f.id)).length,
    noYear: list.filter((f) => f.release_year === null).length,
    noPerfumer: list.filter((f) => !withPerfumer.has(f.id)).length,
    noConc: list.filter((f) => f.concentration === "other").length,
    noFamily: list.filter((f) => f.family_id === null).length,
    noGender: list.filter((f) => f.gender === null).length,
    noAccords: list.filter((f) => f.accords.length === 0).length,
    noSource: list.filter((f) => !f.source_url).length,
    noDescription: list.filter((f) => !f.description_es && !f.description_en).length,
    complete: list.filter(
      (f) =>
        withNotes.has(f.id) && f.release_year !== null && withPerfumer.has(f.id) &&
        f.concentration !== "other" && f.family_id !== null,
    ).length,
    duplicates,
    orphanFlankers,
    concInName,
  });
}
report.sort((a, b) => a.name.localeCompare(b.name));

const totals = Object.fromEntries(
  ["total", "noNotes", "noYear", "noPerfumer", "noConc", "noFamily", "noGender", "noAccords", "noSource", "noDescription", "complete"].map(
    (k) => [k, report.reduce((s, r) => s + r[k], 0)],
  ),
);
const out = { generatedAt: new Date().toISOString(), brands: report.length, totals, report };
const jsonIdx = process.argv.indexOf("--json");
if (jsonIdx > 0) writeFileSync(process.argv[jsonIdx + 1], JSON.stringify(out, null, 2) + "\n");
console.log(JSON.stringify({ brands: out.brands, totals }, null, 1));
for (const r of report) {
  for (const d of r.duplicates) console.log(`DUP  ${r.name}: ${d}`);
  for (const d of r.orphanFlankers) console.log(`FLNK ${r.name}: ${d}`);
  for (const d of r.concInName) console.log(`CONC ${r.name}: ${d}`);
}
