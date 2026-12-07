/**
 * Paper tints per olfactive family (the "Le Cahier" palette). Placeholders,
 * list covers, banners and share images all print on these stocks with ink
 * text, so the same family always reads as the same paper.
 */
const TONES: Record<string, string> = {
  amber: "#e4d2b4",
  gourmand: "#e6d0bd",
  leather: "#dccab3",
  floral: "#e9d6d1",
  chypre: "#d9dbc3",
  citrus: "#ebe0b8",
  green: "#d4dcc5",
  aromatic: "#d3dcd5",
  woody: "#ddd3c2",
};
const DEFAULT_TONE = "#e2d9c8";

/** Paper tone for a fragrance family, used by placeholders, list covers and share images. */
export function listTone(slug?: string | null) {
  const key = Object.keys(TONES).find((prefix) => slug?.startsWith(prefix));
  return key ? TONES[key] : DEFAULT_TONE;
}

/** Stable paper tone for any text (e.g. a username), from the same palette. */
export function toneFor(seed: string) {
  const tones = Object.values(TONES);
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return tones[hash % tones.length];
}
