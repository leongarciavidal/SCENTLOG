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
