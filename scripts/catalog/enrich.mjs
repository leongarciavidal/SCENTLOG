#!/usr/bin/env node
/**
 * Enriches EXISTING catalogue lines with data from an official source.
 *
 *   node scripts/catalog/enrich.mjs <candidate-lines.txt> [--write]
 *
 * Each candidate line (same 13-column format, usually from import-shopify with
 * IMPORT_ALL=1) is matched to the existing line of the same brand, name and
 * concentration. Rules:
 *  - Empty cells are filled. Year, family, perfumers and accords are never
 *    replaced (the candidate usually has none of them).
 *  - Pyramid: filled when empty; when the existing one has no source and the
 *    official one differs, it is replaced and flagged `pyramid=official`.
 *  - Gender: filled when empty; an unsourced value that contradicts the
 *    official store is replaced (reported).
 *  - Flags: src / verified / conf / sizes are added when the line has no src.
 *    A line that already cites a source is left as it is (reported).
 * Without --write it only prints what would change.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "data/catalog/fragrances");
const write = process.argv.includes("--write");
const norm = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const flagsOf = (cell) =>
  new Map(
    (cell ?? "")
      .split(";")
      .filter(Boolean)
      .map((kv) => {
        const at = kv.indexOf("=");
        return at === -1 ? [kv, ""] : [kv.slice(0, at), kv.slice(at + 1)];
      }),
  );
const flagsCell = (map) => [...map].map(([k, v]) => (v === "" ? k : `${k}=${v}`)).join(";");

const files = readdirSync(DIR).filter((f) => f.endsWith(".txt"));
const texts = new Map(files.map((f) => [f, readFileSync(path.join(DIR, f), "utf8").split("\n")]));
const index = new Map(); // brand|name|conc → [file, lineNo]
for (const [file, lines] of texts)
  lines.forEach((line, i) => {
    if (!line.trim() || line.startsWith("#")) return;
    const c = line.split("|");
    index.set(`${c[0]}|${norm(c[1])}|${c[2]}`, [file, i]);
  });

let changed = 0;
for (const cand of readFileSync(process.argv[2], "utf8").split("\n")) {
  if (!cand.trim() || cand.startsWith("#")) continue;
  const n = cand.split("|");
  // Stores often append the brand ("Ari By Ariana Grande"); retry without it.
  const bySuffix = `by${n[0].replace(/-/g, "")}`;
  const bare = norm(n[1]).endsWith(bySuffix) ? norm(n[1]).slice(0, -bySuffix.length) : null;
  const hit =
    index.get(`${n[0]}|${norm(n[1])}|${n[2]}`) ??
    (bare ? index.get(`${n[0]}|${bare}|${n[2]}`) : undefined);
  if (!hit) {
    console.log(`no existing line: ${n[0]} ${n[1]} ${n[2]}`);
    continue;
  }
  const [file, i] = hit;
  const e = texts.get(file)[i].split("|");
  while (e.length < 13) e.push("");
  const ef = flagsOf(e[12]);
  const nf = flagsOf(n[12]);
  const notes = [];
  if (ef.has("src")) {
    // Same official site: only EMPTY cells (pyramid, gender) may be filled.
    const host = (u) => {
      try {
        return new URL(u).hostname.replace(/^www\./, "");
      } catch {
        return null;
      }
    };
    const sameSite = nf.has("src") && host(ef.get("src")) === host(nf.get("src"));
    const fill = [];
    if (sameSite && [e[7], e[8], e[9]].join("") === "" && [n[7], n[8], n[9]].join("") !== "") {
      [e[7], e[8], e[9]] = [n[7], n[8], n[9]];
      fill.push("pyramid added");
    }
    if (sameSite && !e[5] && n[5]) {
      e[5] = n[5];
      fill.push(`gender ${n[5]}`);
    }
    if (fill.length === 0) {
      console.log(`kept (already sourced): ${e[0]} ${e[1]} ${e[2]} ← ${ef.get("src")}`);
      continue;
    }
    texts.get(file)[i] = e.join("|");
    changed += 1;
    console.log(`${file}:${i + 1} ${e[0]} ${e[1]} ${e[2]}: ${fill.join("; ")} (same source)`);
    continue;
  }
  const pyrOld = [e[7], e[8], e[9]].join("|");
  const pyrNew = [n[7], n[8], n[9]].join("|");
  if (pyrNew !== "||" && pyrOld !== pyrNew) {
    if (pyrOld !== "||") {
      ef.set("pyramid", "official");
      notes.push(`pyramid replaced (${pyrOld} → ${pyrNew})`);
    } else notes.push("pyramid added");
    [e[7], e[8], e[9]] = [n[7], n[8], n[9]];
  }
  if (n[5] && e[5] !== n[5]) {
    notes.push(e[5] ? `gender ${e[5]} → ${n[5]}` : `gender ${n[5]}`);
    e[5] = n[5];
  }
  for (const k of ["src", "verified", "conf", "sizes"])
    if (nf.has(k) && !ef.has(k)) ef.set(k, nf.get(k));
  notes.push("source added");
  e[12] = flagsCell(ef);
  texts.get(file)[i] = e.join("|");
  changed += 1;
  console.log(`${file}:${i + 1} ${e[0]} ${e[1]} ${e[2]}: ${notes.join("; ")}`);
}
if (write) for (const [file, lines] of texts) writeFileSync(path.join(DIR, file), lines.join("\n"));
console.log(`${changed} line(s) ${write ? "updated" : "would change (dry run)"}`);
