/** Share text for a list: its own description (shortened), or a fallback sentence. */
export function listShareDescription(
  list: { description: string | null },
  { fallback, max = 180 }: { fallback: string; max?: number },
) {
  const text = list.description?.replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6))}…`;
}
