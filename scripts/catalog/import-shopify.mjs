#!/usr/bin/env node
/**
 * Turns a brand's OFFICIAL Shopify catalogue (the public /products.json that
 * Shopify stores publish) into CANDIDATE catalogue lines for review.
 *
 *   node scripts/catalog/import-shopify.mjs <products.json> --brand <slug> \
 *     --source <https://brand.example/collections/x> [--conc edp|other|auto]
 *
 * --conc auto: read the concentration from the product handle or title
 * ("…-eau-de-parfum", "Extrait de Parfum"); "other" when neither states it.
 *
 * Output (stdout): pipe-separated lines in the data/catalog format, ready to
 * review and paste into a data/catalog/fragrances/*.txt file. Nothing is
 * written to the database: the normal catalog:build → migration flow applies,
 * with its validation and duplicate checks.
 *
 * Honesty rules:
 *  - Sets, duos, discovery boxes, calendars, samples, body/home products are
 *    skipped (by title / tags / variant names).
 *  - Notes are taken only from an explicit "Top / Heart / Base notes" text and
 *    mapped to the controlled vocabulary in notes.txt. Notes that do not map
 *    are reported on stderr for review — never invented, never guessed. A
 *    pyramid is only kept when EVERY note of it maps, so no partial pyramid
 *    pretends to be complete.
 *  - Year, perfumer, family and accords stay empty: Shopify listings rarely
 *    state them reliably. Fill them from verified sources afterwards.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? null : process.argv[i + 1];
};
const file = process.argv[2];
const brand = arg("brand");
const source = arg("source");
const conc = arg("conc") ?? "other";
const today = new Date().toISOString().slice(0, 10);
if (!file || !brand || !source) {
  console.error(
    "usage: import-shopify.mjs <products.json> --brand <slug> --source <url> [--conc edp]",
  );
  process.exit(1);
}

// --- vocabulary --------------------------------------------------------------
const notes = new Map(); // normalised name → slug
for (const line of readFileSync(path.join(ROOT, "data/catalog/notes.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [slug, en, es] = line.split("|").map((c) => c.trim());
  for (const n of [slug.replace(/-/g, " "), en, es]) notes.set(normalise(n), slug);
}
// Marketing words around a raw material ("Italian Bergamot Orpur®", "Rose Absolute").
const NOISE =
  /\b(absolute|absolu|essence|essential|oil|extract|co2|orpur|he|je|pure|jungle|neo|superessence|sustainable|upcycling|upcycled|accord|natural|madagascan|madagascar|italian|calabrian|sicilian|turkish|bulgarian|indian|haitian|egyptian|moroccan|tunisian|somali|somalia|venezuelan|australian|texas|virginian|african|mysore|sri lankan|french|grasse|resinoid|resinoide|butter|wood|tree|heart|leaf|leaves|seed|seeds|bean|beans)\b|[®™©]/gi;
function normalise(s) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
// Spelling variants → vocabulary slug (after the noise words are removed).
const ALIASES = {
  cedarwood: "cedar",
  "cedar wood": "cedar",
  jasmin: "jasmine",
  "jasmine sambac": "jasmine",
  "orange flower": "orange-blossom",
  aldehyde: "aldehydes",
  tonka: "tonka-bean",
  frankincense: "incense",
  olibanum: "incense",
  "white musk": "musk",
  musks: "musk",
  "sweet almond": "almond",
  rhum: "rum",
  vetyver: "vetiver",
  cistus: "labdanum",
  treemoss: "moss",
  cocoa: "cacao",
  "ylang ylang": "ylang-ylang",
  marine: "marine-notes",
  salty: "salt",
  "sea salt": "salt",
  "black pepper": "pepper",
  "pink peppercorn": "pink-pepper",
  "pink berries": "pink-pepper",
  orris: "iris",
  "lemon zest": "lemon",
};

function mapNote(raw) {
  const plain = normalise(raw);
  if (notes.has(plain)) return notes.get(plain);
  const stripped = normalise(raw.replace(NOISE, " "));
  if (stripped && notes.has(stripped)) return notes.get(stripped);
  for (const candidate of [stripped, stripped.replace(/s$/, "")]) {
    if (notes.has(candidate)) return notes.get(candidate);
    if (ALIASES[candidate]) return ALIASES[candidate];
  }
  return null;
}

// --- products ----------------------------------------------------------------
const SKIP =
  /\b(set|duo|trio|coffret|discovery|initiation|calendar|sample|miniature|mini|travel|refill|candle|soap|lotion|cream|shower|body|hair|deodorant|home|room|diffuser|gift|bundle box|layer)\b/i;
const products = JSON.parse(readFileSync(file, "utf8")).products ?? [];
const unknown = new Map();
const out = [];
const seen = new Set();

for (const p of products) {
  const variants = (p.variants ?? []).map((v) => v.title ?? "");
  // Tags are noisy (multilingual keywords): only exact set-like tags count.
  const setTag = (p.tags ?? []).some((t) =>
    /^(set|duo|discovery set|layer lab|gift set)$/i.test(t),
  );
  const text = `${p.title} ${variants.join(" ")}`;
  if (
    setTag ||
    SKIP.test(text) ||
    /\+|\bx\b/i.test(p.title) ||
    /\d+\s*x\s*\d/i.test(variants.join(" "))
  ) {
    console.error(`skip (not a single fragrance): ${p.title}`);
    continue;
  }
  const name = titleCase(
    p.title
      .replace(/\b(eau de parfum|eau de toilette|extrait de parfum|parfum|edp|edt)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim(),
  );
  if (seen.has(name.toLowerCase())) continue;
  seen.add(name.toLowerCase());

  const sizes = [
    ...new Set(
      variants.flatMap((v) => [...v.matchAll(/(\d{2,4})\s*ml/gi)].map((m) => Number(m[1]))),
    ),
  ].sort((a, b) => a - b);

  const body = (p.body_html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
  const layer = (label) => {
    const m = body.match(
      new RegExp(
        `${label}\\s*notes?\\s*:?\\s*(.*?)(?=(top|head|heart|mid(?:dle)?|base)\\s*notes?|ingredients|discover|full description|$)`,
        "i",
      ),
    );
    return m
      ? m[1]
          .split(/,|\band\b/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  };
  const pyramid = [layer("(?:top|head)"), layer("(?:heart|mid(?:dle)?)"), layer("base")];
  let mapped = pyramid.map((raw) => raw.map(mapNote));
  const complete = pyramid.some((l) => l.length) && mapped.every((l) => l.every(Boolean));
  if (!complete) {
    pyramid.flat().forEach((raw, i) => {
      if (!mapNote(raw)) unknown.set(normalise(raw), (unknown.get(normalise(raw)) ?? 0) + 1);
    });
    mapped = [[], [], []];
  }

  const flags = [`src=${source}`, `verified=${today}`, "conf=medium"];
  if (sizes.length) flags.push(`sizes=${sizes.join("/")}`);
  const [top, heart, base] = mapped.map((l) => [...new Set(l)].join(","));
  out.push(
    [
      brand,
      name,
      conc === "auto" ? detectConc(`${p.handle} ${p.title}`) : conc,
      "",
      "",
      "",
      "",
      top,
      heart,
      base,
      "",
      "",
      flags.join(";"),
    ].join("|"),
  );
}

function detectConc(text) {
  const t = text.toLowerCase();
  if (/extrait/.test(t)) return "extrait";
  if (/eau[- ]de[- ]parfum/.test(t)) return "edp";
  if (/eau[- ]de[- ]toilette/.test(t)) return "edt";
  if (/eau[- ]de[- ]cologne|\bcologne\b/.test(t)) return "edc";
  if (/\bparfum\b/.test(t)) return "parfum";
  return "other";
}

function titleCase(s) {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s\-(])([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase());
}

console.log(out.join("\n"));
if (unknown.size) {
  console.error(
    `\nNotes not in the vocabulary (pyramids left empty for those products):\n  ${[...unknown]
      .sort((a, b) => b[1] - a[1])
      .map(([n, c]) => `${n} (${c})`)
      .join("\n  ")}`,
  );
}
