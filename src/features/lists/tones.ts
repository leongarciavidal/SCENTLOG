/**
 * One hue per olfactive family. Placeholders, list covers and banners mix the
 * hue into the active theme's surface (`familyTint`), so the same family reads
 * the same in dark and light mode. Share images (OG) cannot read CSS
 * variables and use the fixed dark mix from `listTone`.
 */
const HUES: Record<string, string> = {
  amber: "#c8893a",
  gourmand: "#b86f4a",
  leather: "#8f6a4a",
  floral: "#c0707f",
  chypre: "#7f8a4e",
  citrus: "#c9b347",
  green: "#5e9a6b",
  aromatic: "#5b8f8c",
  woody: "#8a7a63",
};
const DEFAULT_HUE = "#8a8378";

function hueFor(slug?: string | null) {
  const key = Object.keys(HUES).find((prefix) => slug?.startsWith(prefix));
  return key ? HUES[key] : DEFAULT_HUE;
}

/** CSS background for a family, adapted to the active theme. */
export function familyTint(slug?: string | null, strength = 18) {
  return `color-mix(in oklab, ${hueFor(slug)} ${strength}%, var(--color-surface))`;
}

/** Fixed dark tone for a family (share images), mixed with the dark surface. */
export function listTone(slug?: string | null) {
  const hex = hueFor(slug).slice(1);
  const mix = (i: number) => {
    const hue = parseInt(hex.slice(i, i + 2), 16);
    const base = parseInt("1c1b19".slice(i, i + 2), 16);
    return Math.round(base + (hue - base) * 0.3)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${mix(0)}${mix(2)}${mix(4)}`;
}

/** Stable tint for any text (e.g. a username), from the same hues. */
export function tintFor(seed: string) {
  const keys = Object.keys(HUES);
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return familyTint(keys[hash % keys.length], 22);
}
