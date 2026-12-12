#!/usr/bin/env node
/**
 * Turns product pages of a brand's OFFICIAL PrestaShop store (e.g.
 * montaleparfums.com) into CANDIDATE catalogue lines for review, like
 * import-shopify.mjs does for Shopify stores.
 *
 *   node scripts/catalog/import-prestashop.mjs <urls.txt> --brand <slug> \
 *     --cache <dir> [--delay 1200] [--families amber=amber,floral=floral]
 *
 * <urls.txt>: one product page URL per line (from the store's own sitemap).
 * Pages are fetched politely (one at a time, --delay ms apart, a plain
 * identifying User-Agent) and cached in --cache, so a re-run fetches nothing
 * new. Only pages the site's robots.txt allows should be listed.
 *
 * What is read, and only when the page states it:
 *  - name: the schema.org Product name (the brand's current name);
 *  - concentration: the page title ("Name : Eau de Parfum");
 *  - family: the store's own olfactory category, through --families
 *    (category → families.txt slug); unmapped categories stay empty;
 *  - notes: the "Top / Heart / Base Notes" lines, mapped to notes.txt
 *    (a pyramid is kept only when every note maps; others go to stderr);
 *  - sizes: the ml of the offers.
 * Descriptions are never copied. Year, perfumer, gender and accords stay
 * empty: the store does not state them.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { mapNote, normalise } from "./lib/notes.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? null : process.argv[i + 1];
};
const file = process.argv[2];
const brand = arg("brand");
const cache = arg("cache");
const delay = Number(arg("delay") ?? 1200);
const families = Object.fromEntries(
  (arg("families") ?? "")
    .split(",")
    .filter(Boolean)
    .map((pair) => pair.split("=").map((s) => s.trim().toLowerCase())),
);
if (!file || !brand || !cache) {
  console.error("usage: import-prestashop.mjs <urls.txt> --brand <slug> --cache <dir>");
  process.exit(1);
}
mkdirSync(cache, { recursive: true });
const today = new Date().toISOString().slice(0, 10);
const UA = "Mozilla/5.0 (compatible; SCENTLOG-catalog/1.0; +https://www.scentlog.app)";

const familySlugs = new Set(
  readFileSync(path.join(ROOT, "data/catalog/families.txt"), "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .map((l) => l.split("|")[0].trim()),
);
for (const [category, slug] of Object.entries(families)) {
  if (!familySlugs.has(slug)) throw new Error(`--families: unknown family "${slug}" (${category})`);
}

// --- existing records of this brand (never duplicated) -------------------------
const existing = new Set();
for (const f of readdirSync(path.join(ROOT, "data/catalog/fragrances"))) {
  if (!f.endsWith(".txt")) continue;
  for (const line of readFileSync(path.join(ROOT, "data/catalog/fragrances", f), "utf8").split(
    "\n",
  )) {
    const c = line.split("|").map((x) => x.trim());
    if (c[0] === brand && c[1]) existing.add(`${normalise(c[1]).replace(/ /g, "")}|${c[2]}`);
  }
}

// --- fetch (cached) ------------------------------------------------------------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function page(url) {
  const key = path.join(cache, url.replace(/[^a-z0-9]+/gi, "_").slice(-150) + ".html");
  if (existsSync(key)) return readFileSync(key, "utf8");
  await sleep(delay);
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" } });
  if (!res.ok) {
    console.error(`skip ${url}: HTTP ${res.status}`);
    return null;
  }
  const html = await res.text();
  writeFileSync(key, html);
  return html;
}

const decode = (s) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&apos;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const text = (html) =>
  decode(
    html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ")
      .replace(/<[^>]+>/g, "\n"),
  )
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

function product(html) {
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1]);
      if (data["@type"] === "Product") return data;
    } catch {
      /* not JSON we can read */
    }
  }
  return null;
}

function detectConc(title) {
  const t = title.toLowerCase();
  if (/extrait de parfum/.test(t)) return "extrait";
  if (/eau de parfum/.test(t)) return "edp";
  if (/eau de toilette/.test(t)) return "edt";
  if (/eau de cologne/.test(t)) return "edc";
  return "other";
}

/** "Top Notes", ":", "A, B" (or "Top Notes : A, B") → ["A", "B"]. */
function pyramid(lines, label) {
  const i = lines.findIndex((l) => new RegExp(`^${label} notes?\\s*:?$`, "i").test(l));
  let value = null;
  if (i !== -1) {
    value = lines[i + 1] === ":" ? lines[i + 2] : lines[i + 1];
    value = value?.replace(/^:\s*/, "");
  } else {
    const inline = lines.find((l) => new RegExp(`^${label} notes?\\s*:`, "i").test(l));
    value = inline?.replace(new RegExp(`^${label} notes?\\s*:\\s*`, "i"), "");
  }
  return value
    ? value
        .split(/,|\band\b/)
        .map((n) => n.trim())
        .filter(Boolean)
    : [];
}

const SKIP = /\b(set|coffret|discovery|gift|box|kit|candle|cream|body|lotion|shower|soap)\b/i;
const urls = readFileSync(file, "utf8")
  .split("\n")
  .map((u) => u.trim())
  .filter(Boolean);
const out = [];
const unknown = new Map();
const seen = new Set();
for (const url of urls) {
  const html = await page(url);
  if (!html) continue;
  const p = product(html);
  if (!p?.name) {
    console.error(`skip ${url}: no product data`);
    continue;
  }
  const name = decode(p.name).trim();
  if (SKIP.test(name)) {
    console.error(`skip ${name}: not a single fragrance`);
    continue;
  }
  const title = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "");
  const conc = detectConc(title);
  const key = `${normalise(name).replace(/ /g, "")}|${conc}`;
  if (existing.has(key)) {
    console.error(`exists ${name} (${conc})`);
    continue;
  }
  if (seen.has(key)) continue;
  seen.add(key);

  const lines = text(html);
  const raw = ["Top", "Heart", "Base"].map((label) => pyramid(lines, label));
  let mapped = raw.map((list) => list.map(mapNote));
  if (mapped.flat().some((n) => n === null)) {
    raw.flat().forEach((n, i) => {
      if (mapped.flat()[i] === null) unknown.set(n, (unknown.get(n) ?? 0) + 1);
    });
    mapped = [[], [], []];
  }
  const [top, heart, base] = mapped.map((l) => [...new Set(l)].join(","));
  const sizes = [
    ...new Set(
      [p.offers ?? []]
        .flat()
        .map((o) => Number(String(o.name ?? "").match(/(\d+)\s*ml/i)?.[1]))
        .filter((n) => n > 0),
    ),
  ].sort((a, b) => b - a);
  const family = families[String(p.category ?? "").toLowerCase()] ?? "";
  const flags = [`src=${url}`, `verified=${today}`, "conf=medium"];
  if (sizes.length) flags.push(`sizes=${sizes.join("/")}`);
  out.push([brand, name, conc, "", family, "", "", top, heart, base, "", "", flags.join(";")]);
}

console.log(out.map((r) => r.join("|")).join("\n"));
if (unknown.size) {
  console.error(
    `\nNotes not in the vocabulary (pyramids left empty for those products):\n  ${[...unknown]
      .sort((a, b) => b[1] - a[1])
      .map(([n, c]) => `${n} (${c})`)
      .join("\n  ")}`,
  );
}
