const TONES: Record<string, string> = {
  amber: "#2a2520",
  gourmand: "#2b241e",
  leather: "#28231f",
  floral: "#28222a",
  chypre: "#232823",
  citrus: "#29281f",
  green: "#1f2a25",
  aromatic: "#1f2829",
  woody: "#25252a",
};

/** Dark tone for a fragrance family, used by list covers and share images. */
export function listTone(slug?: string | null) {
  const key = Object.keys(TONES).find((prefix) => slug?.startsWith(prefix));
  return key ? TONES[key] : "#2c3440";
}

/** Stable dark tone for any text (e.g. a username), from the same palette. */
export function toneFor(seed: string) {
  const tones = Object.values(TONES);
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return tones[hash % tones.length];
}
