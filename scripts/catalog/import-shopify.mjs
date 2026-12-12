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
import { readdirSync, readFileSync } from "node:fs";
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
// Store base URL (e.g. https://brand.example/fr-fr): each line then cites its own
// product page (<store>/products/<handle>) instead of the collection URL.
const store = arg("store")?.replace(/\/$/, "") ?? null;
// Only these product_type values (comma-separated, case-insensitive), e.g. "Eau de Parfum,Extrait".
const onlyTypes =
  arg("types")
    ?.split(",")
    .map((t) => t.trim().toLowerCase()) ?? null;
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
  "pink grapefruit": "grapefruit",
  "cane sugar": "sugar",
  "damask rose": "rose",
  ozone: "ozonic-notes",
  "mohea vanilla": "vanilla",
  "tahitian vanilla": "vanilla",
  "vanilla berries": "vanilla",
  "musky vanilla": "vanilla",
  "precious woods": "woody-notes",
  "amber woods": "amberwood",
  "sardinian myrtle": "myrtle",
  "fior di latte": "milk",
  "ambrette seed musk mallow": "ambrette",
  "distilled rhum": "rum",
  "barricaded rhum": "rum",
  "green tea leaves": "green-tea",
  "mate tea": "mate",
  whiskey: "whisky",
  oakwood: "oak",
  "paraguay petitgrain": "petitgrain",
  cassis: "blackcurrant",
  "gin spirit": "gin",
  vervain: "verbena",
  "wild juniper": "juniper",
  guanabana: "soursop",
  "flambeed peach": "peach",
  "yellow pitaya": "pitaya",
  "mango smoothie accord": "mango-ripe",
  "yellow melon": "melon",
  boswellia: "incense",
  "rose of pakistan": "rose",
  "cookie accord": "biscuit",
  "toasted coffee": "coffee",
  storace: "styrax",
  resin: "resins",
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
  ambrox: "ambroxan",
  guaicwood: "guaiac-wood",
  "guaiac": "guaiac-wood",
  "damascena rose": "rose",
  "rose damascena": "rose",
  "bourbon vanilla": "vanilla",
  lavander: "lavender",
  davan: "davana",
  "fir balsam": "fir-resin",
  spearmint: "mint",
  "green apple": "apple",
  "white peach": "peach",
  "violet leaves": "violet-leaf",
  "violet leaf": "violet-leaf",
  opopanax: "opoponax",
  "blond woods": "woody-notes",
  "tobacco leaf": "tobacco",
  pine: "pine-needles",
  "juniper berries": "juniper",
  "juniper berry": "juniper",
  "black cherry": "cherry",
  redcurrant: "currant",
  "red currant": "currant",
  "petit grain": "petitgrain",
  "jasmine petal": "jasmine",
  "salty marine": "marine-notes",
  "musk acord": "musk",
  "trio of rose": "rose",
  "rose de mai": "rose",
  cashmere: "cashmeran",
  "cashmere wood": "cashmeran",
  "javanese patchouli": "patchouli",
  agarwood: "oud",
  "coconut milk": "coconut",
  absinthe: "wormwood",
  peppermint: "mint",
  bigarade: "bitter-orange",
  narcissis: "narcissus",
  "rice notes": "rice",
  "orange zest": "orange",
  ozonic: "ozonic-notes",
  "dry woods": "dry-wood",
  "leathery notes": "leather",
  "jamaican pepper": "allspice",
  "white musks": "musk",
  litchi: "lychee",
  "black currant": "blackcurrant",
  citruses: "citrus",
  "citrus notes": "citrus",
  "citrus accords": "citrus",
  "mandarin orange": "mandarin",
  woody: "woody-notes",
  "woody accords": "woody-notes",
  "spicy notes": "spices",
  "spicy accords": "spices",
  "oak moss": "oakmoss",
  affron: "saffron",
  "grape fruit": "grapefruit",
  cardamon: "cardamom",
  tagetus: "tagetes",
  "sandal wood": "sandalwood",
  andalwood: "sandalwood",
  "sweet orange": "orange",
  "agarwood oud": "oud",
  "dry amber": "amber",
  "whipped cream": "chantilly",
  guaiacwood: "guaiac-wood",
  "wild berries": "red-berries",
  "marine note": "marine-notes",
  passionfruit: "passion-fruit",
  "tuscan iris": "iris",
  "frangipani blossom": "frangipani",
  "hay notes": "hay",
};

function mapNote(raw) {
  const plain = normalise(raw);
  if (notes.has(plain)) return notes.get(plain);
  if (ALIASES[plain]) return ALIASES[plain];
  const stripped = normalise(raw.replace(NOISE, " "));
  if (stripped && notes.has(stripped)) return notes.get(stripped);
  for (const candidate of [stripped, stripped.replace(/s$/, "")]) {
    if (notes.has(candidate)) return notes.get(candidate);
    if (ALIASES[candidate]) return ALIASES[candidate];
  }
  return null;
}

// --- existing records of this brand (never duplicated) --------------------------
const existing = new Map(); // normalised name → Set of concentrations
for (const f of ["10-designer", "20-niche", "30-middle-eastern", "40-mass", "50-additions"].concat(
  (() => {
    try {
      return readdirSync(path.join(ROOT, "data/catalog/fragrances"))
        .filter((x) => x.endsWith(".txt"))
        .map((x) => x.replace(/\.txt$/, ""));
    } catch {
      return [];
    }
  })(),
)) {
  let text = "";
  try {
    text = readFileSync(path.join(ROOT, `data/catalog/fragrances/${f}.txt`), "utf8");
  } catch {
    continue;
  }
  for (const line of text.split("\n")) {
    const c = line.split("|").map((x) => x.trim());
    if (c[0] !== brand || !c[1]) continue;
    const key = normalise(c[1]).replace(/ /g, "");
    existing.set(key, new Set([...(existing.get(key) ?? []), c[2]]));
  }
}

// --- products ----------------------------------------------------------------
const SKIP =
  /\b(set|duo|trio|coffret|discovery|initiation|calendar|sample|miniature|mini|travel|refill|candle|soap|lotion|cream|shower|body|hair|deodorant|home|room|diffuser|gift|bundle box|layer)\b/i;
const products = JSON.parse(readFileSync(file, "utf8")).products ?? [];
const unknown = new Map();
const out = [];
const seen = new Map();
const GENDERS_BY_LABEL = {
  men: "m",
  man: "m",
  him: "m",
  homme: "m",
  women: "f",
  woman: "f",
  her: "f",
  femme: "f",
  unisex: "u",
};

for (const p of products) {
  if (
    onlyTypes &&
    !onlyTypes.some((t) => (p.product_type ?? "").trim().toLowerCase().startsWith(t))
  )
    continue;
  const variants = (p.variants ?? []).map((v) => v.title ?? "");
  // Tags are noisy (multilingual keywords): only exact set-like tags count.
  const setTag = (p.tags ?? []).some((t) =>
    /^(set|duo|discovery set|layer lab|gift set)$/i.test(t),
  );
  // Excluded when the title says so, or when EVERY variant is a sample/set
  // (a 10 ml miniature next to full sizes does not exclude the fragrance).
  const allVariantsSkip = variants.length > 0 && variants.every((v) => SKIP.test(v));
  if (
    setTag ||
    SKIP.test(p.title) ||
    allVariantsSkip ||
    // Oils, incense and solid products sold by weight are not sprays.
    /\b(grm|gm|grams?|bakhoor|bukhoor|dukhoon|dehn|oil|attar|mukhalat|duet)\b/i.test(p.title) ||
    /\+|\bx\b/i.test(p.title) ||
    /\d+\s*x\s*\d/i.test(variants.join(" "))
  ) {
    console.error(`skip (not a single fragrance): ${p.title}`);
    continue;
  }
  const name = titleCase(
    p.title
      .replace(/\s*\|\s*/g, " ")
      .replace(/\b(eau de parfum|eau de toilette|extrait de parfum|extrait|parfum|edp|edt)\b/gi, "")
      .replace(/\b\d+([.,]\d+)?\s*ml\b/gi, "")
      .replace(/\s*[-–—|,]\s*$/, "")
      .replace(/^\s*[-–—|,]\s*/, "")
      .replace(/\s+/g, " ")
      .trim(),
  );
  // Concentration: name / handle / type first; otherwise an explicit statement
  // in the official description ("Eau de Parfum", "Extrait de Parfum").
  // The ingredient list ("PARFUM (FRAGRANCE)") never counts.
  const description = (p.body_html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .split(/ingredients|ingrédients|composition\s*:/i)[0];
  let theConc =
    conc === "auto" ? detectConc(`${p.handle} ${p.title} ${p.product_type ?? ""}`) : conc;
  if (theConc === "other" && (conc === "auto" || conc === "other")) {
    const stated = detectConc(description.replace(/\bparfum\s*\(fragrance\)/gi, ""), true);
    if (stated !== "other") theConc = stated;
  }
  const key = `${name.toLowerCase()}|${theConc}`;
  const known = existing.get(normalise(name).replace(/ /g, ""));
  // "other" = concentration unknown: it matches any concentration of that name.
  // IMPORT_ALL=1 lists existing ones too (used to enrich existing records).
  if (
    !process.env.IMPORT_ALL &&
    known &&
    (known.has(theConc) || theConc === "other" || known.has("other"))
  ) {
    console.error(`skip (already in the catalogue): ${name} ${theConc}`);
    continue;
  }

  const sizes = [
    ...new Set(
      [...variants, p.title, p.product_type ?? ""].flatMap((v) =>
        [...v.matchAll(/(\d{2,4})\s*ml/gi)].map((m) => Number(m[1])),
      ),
    ),
  ]
    .filter((ml) => ml >= 15)
    .sort((a, b) => a - b);
  // Same fragrance listed once per size: merge the sizes into the first entry.
  if (seen.has(key)) {
    const row = seen.get(key);
    row.sizes = [...new Set([...row.sizes, ...sizes])].sort((a, b) => a - b);
    continue;
  }

  const body = (p.body_html ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
  const layer = (label) => {
    const m = body.match(
      new RegExp(
        `${label}\\s*:?\\s*(.*?)(?=(top|head|heart|mid(?:dle)?|base)\\s*notes?|notes?\\s*de\\s*(t[êe]te|c[oœ]ur|fond)|ingredients|ingrédients|discover|full description|$)`,
        "i",
      ),
    );
    return m
      ? m[1]
          .split(/,|&|\band\b/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  };
  const pyramid = [
    layer("(?:(?:top|head)\\s*notes?|notes?\\s*de\\s*t[êe]te)"),
    layer("(?:(?:heart|mid(?:dle)?)\\s*notes?|notes?\\s*de\\s*c[oœ]ur)"),
    layer("(?:base\\s*notes?|notes?\\s*de\\s*fond)"),
  ];
  let mapped = pyramid.map((raw) => raw.map(mapNote));
  const complete = pyramid.some((l) => l.length) && mapped.every((l) => l.every(Boolean));
  if (!complete) {
    pyramid.flat().forEach((raw) => {
      if (!mapNote(raw)) unknown.set(normalise(raw), (unknown.get(normalise(raw)) ?? 0) + 1);
    });
    mapped = [[], [], []];
  }

  const gender =
    GENDERS_BY_LABEL[(p.product_type ?? "").trim().toLowerCase()] ??
    (p.tags ?? []).map((t) => GENDERS_BY_LABEL[t.trim().toLowerCase()]).find(Boolean) ??
    "";
  const [top, heart, base] = mapped.map((l) => [...new Set(l)].join(","));
  const row = { name, conc: theConc, gender, top, heart, base, sizes, handle: p.handle };
  seen.set(key, row);
  out.push(row);
}

/** strict: only full, unambiguous phrases (used on free text). */
function detectConc(text, strict = false) {
  const t = text.toLowerCase();
  if (strict) {
    if (/extrait de parfum/.test(t)) return "extrait";
    if (/eau de parfum/.test(t)) return "edp";
    if (/eau de toilette/.test(t)) return "edt";
    if (/eau de cologne/.test(t)) return "edc";
    return "other";
  }
  if (/extrait/.test(t)) return "extrait";
  if (/eau[- ]de[- ]parfum|\bedp\b/.test(t)) return "edp";
  if (/eau[- ]de[- ]toilette|\bedt\b/.test(t)) return "edt";
  if (/eau[- ]de[- ]cologne|\bedc\b/.test(t)) return "edc";
  if (/\bparfum\b/.test(t)) return "parfum";
  return "other";
}

function titleCase(s) {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s\-(])([a-zà-ÿ])/g, (_, a, b) => a + b.toUpperCase());
}

console.log(
  out
    .map((r) => {
      const src = store ? `${store}/products/${r.handle}` : source;
      const flags = [`src=${src}`, `verified=${today}`, "conf=medium"];
      if (r.sizes.length) flags.push(`sizes=${r.sizes.join("/")}`);
      return [
        brand,
        r.name,
        r.conc,
        "",
        "",
        r.gender,
        "",
        r.top,
        r.heart,
        r.base,
        "",
        "",
        flags.join(";"),
      ].join("|");
    })
    .join("\n"),
);
if (unknown.size) {
  console.error(
    `\nNotes not in the vocabulary (pyramids left empty for those products):\n  ${[...unknown]
      .sort((a, b) => b[1] - a[1])
      .map(([n, c]) => `${n} (${c})`)
      .join("\n  ")}`,
  );
}
