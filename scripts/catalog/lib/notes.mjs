/**
 * Shared by the catalogue importers: the controlled note vocabulary
 * (data/catalog/notes.txt) and how raw note names from brand sites map onto
 * it. A note that does not map returns null: never guessed.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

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
export function normalise(s) {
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
  guaiac: "guaiac-wood",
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
  // Montale (montaleparfums.com)
  "grey amber": "ambergris",
  "rose petals": "rose",
  "lotus flower": "lotus",
  teakwood: "teak",
  balsam: "balsamic",
  "black musk": "musk",
  "tahara musk": "musk",
  "white cedar": "cedar",
  "brazilian tonka": "tonka-bean",
  "ripe banana": "banana",
  "incense resin": "incense",
  "heliotrope flower": "heliotrope",
  litchee: "lychee",
  "almond powder": "almond",
  "milky mousse": "milk",
  "thai basil": "basil",
  "frangipani flower": "frangipani",
  date: "dates",
  "warm ginger": "ginger",
  "cambodian oud": "oud",
  "cuban tobacco": "tobacco",
  "tiare flower": "tiare",
  "taif rose": "taif-rose",
};

export function mapNote(raw) {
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
