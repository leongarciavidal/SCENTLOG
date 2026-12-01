#!/usr/bin/env node
/**
 * Imports a personal collection (data/my-collection.json) into SCENTLOG.
 *
 *   npm run collection:import               → asks for your email + password
 *   npm run collection:import -- --dry-run  → shows what would change
 *
 * How it stays safe:
 *   - It signs in AS YOU with the public (publishable) key, so Row Level
 *     Security applies exactly as in the website: it can only write your own
 *     diary. No service/secret key, no hard-coded user id.
 *   - The password is typed in your own terminal (hidden), sent only to your
 *     Supabase project, and never stored.
 *   - Idempotent: running it again does not duplicate anything. New fragrances
 *     are added; for ones already in your diary only quantity and bottle
 *     sizes are updated — your ratings, notes and status are never touched.
 *
 * Which project it writes to depends on .env.local
 * (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

import { createClient } from "@supabase/supabase-js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const fileArg = args.indexOf("--file");
const file = path.resolve(ROOT, fileArg === -1 ? "data/my-collection.json" : args[fileArg + 1]);

try {
  process.loadEnvFile(path.join(ROOT, ".env.local"));
} catch {
  // Variables may also come from the environment.
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  console.error(
    "✗ Falta NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local",
  );
  process.exit(1);
}

const STATUSES = new Set(["owned", "tested", "wishlist", "finished"]);

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true,
    });
    if (hidden) {
      // Print the prompt, then mask everything typed.
      rl._writeToOutput = (text) => {
        if (text.startsWith(question)) rl.output.write(question);
        else if (text === "\r\n" || text === "\n") rl.output.write(text);
        else rl.output.write("*".repeat(text.length));
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

// ---------------------------------------------------------------------------
// 1. Read and validate the file
// ---------------------------------------------------------------------------
const collection = JSON.parse(fs.readFileSync(file, "utf8"));
const items = collection.items ?? [];
const problems = [];
const seen = new Set();
for (const [i, item] of items.entries()) {
  const where = `items[${i}] (${item.slug})`;
  if (!item.slug) problems.push(`${where}: falta slug`);
  if (seen.has(item.slug)) problems.push(`${where}: repetido (usa quantity en lugar de duplicar)`);
  seen.add(item.slug);
  const status = item.status ?? "owned";
  if (!STATUSES.has(status)) problems.push(`${where}: estado no válido ${status}`);
  const quantity = item.quantity ?? 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99)
    problems.push(`${where}: quantity debe estar entre 1 y 99`);
  const sizes = item.bottle_sizes_ml ?? [];
  if (sizes.length > quantity) problems.push(`${where}: más tamaños que unidades`);
  if (sizes.some((s) => !Number.isInteger(s) || s <= 0 || s > 2000))
    problems.push(`${where}: tamaño no válido`);
}
if (problems.length) {
  console.error(`✗ Revisa ${path.relative(ROOT, file)}:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}

console.log(`Proyecto: ${url}`);
console.log(`Archivo:  ${path.relative(ROOT, file)} · ${items.length} perfumes`);
if ((collection.pending ?? []).length)
  console.log(`(${collection.pending.length} pendientes de identificar: no se importan)`);

// ---------------------------------------------------------------------------
// 2. Sign in as the owner of the collection
// ---------------------------------------------------------------------------
const email = process.env.SCENTLOG_EMAIL || (await ask("Email de tu cuenta de SCENTLOG: "));
const password =
  process.env.SCENTLOG_PASSWORD || (await ask("Contraseña (no se muestra): ", { hidden: true }));

const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data: auth, error: authError } = await supabase.auth.signInWithPassword({
  email,
  password,
});
if (authError) {
  console.error(`✗ No se pudo iniciar sesión: ${authError.message}`);
  process.exit(1);
}
const userId = auth.user.id;
const { data: profile } = await supabase
  .from("profiles")
  .select("username")
  .eq("id", userId)
  .single();
console.log(`✓ Sesión iniciada como @${profile?.username ?? "?"}`);

// ---------------------------------------------------------------------------
// 3. Resolve catalogue slugs
// ---------------------------------------------------------------------------
const slugs = items.map((item) => item.slug);
const { data: fragrances, error: fragError } = await supabase
  .from("fragrances")
  .select("id, slug, name, brand:brands ( name )")
  .in("slug", slugs);
if (fragError) {
  console.error(`✗ ${fragError.message}`);
  process.exit(1);
}
const bySlug = new Map(fragrances.map((f) => [f.slug, f]));
const missing = slugs.filter((slug) => !bySlug.has(slug));
if (missing.length) {
  console.error(
    `✗ Estos perfumes no están en el catálogo de este proyecto (¿falta "npm run db:push"?):\n  ${missing.join("\n  ")}`,
  );
  process.exit(1);
}

const { data: existingRows, error: existingError } = await supabase
  .from("user_fragrances")
  .select("fragrance_id, quantity, bottle_sizes_ml")
  .eq("user_id", userId)
  .in(
    "fragrance_id",
    fragrances.map((f) => f.id),
  );
if (existingError) {
  console.error(`✗ ${existingError.message}`);
  process.exit(1);
}
const existing = new Map(existingRows.map((row) => [row.fragrance_id, row]));

// ---------------------------------------------------------------------------
// 4. Apply
// ---------------------------------------------------------------------------
const summary = { added: 0, updated: 0, unchanged: 0 };
for (const item of items) {
  const fragrance = bySlug.get(item.slug);
  const label = `${fragrance.brand?.name ?? ""} ${fragrance.name}`.trim();
  const quantity = item.quantity ?? 1;
  const sizes = item.bottle_sizes_ml ?? [];
  const current = existing.get(fragrance.id);

  if (!current) {
    summary.added += 1;
    console.log(`  + ${label}${quantity > 1 ? ` ×${quantity}` : ""}`);
    if (dryRun) continue;
    const { error } = await supabase.from("user_fragrances").insert({
      user_id: userId,
      fragrance_id: fragrance.id,
      status: item.status ?? "owned",
      quantity,
      bottle_sizes_ml: sizes,
    });
    if (error) throw new Error(`${label}: ${error.message}`);
    continue;
  }

  const sameSizes = JSON.stringify(current.bottle_sizes_ml ?? []) === JSON.stringify(sizes);
  if (current.quantity === quantity && sameSizes) {
    summary.unchanged += 1;
    continue;
  }
  summary.updated += 1;
  console.log(`  ~ ${label}: unidades ${current.quantity} → ${quantity}`);
  if (dryRun) continue;
  const { error } = await supabase
    .from("user_fragrances")
    .update({ quantity, bottle_sizes_ml: sizes })
    .eq("user_id", userId)
    .eq("fragrance_id", fragrance.id);
  if (error) throw new Error(`${label}: ${error.message}`);
}

await supabase.auth.signOut();
console.log(
  `${dryRun ? "Simulación" : "✓ Hecho"}: ${summary.added} añadidos, ${summary.updated} actualizados, ${summary.unchanged} sin cambios.`,
);
