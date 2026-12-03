export const VIDEO_PLATFORMS = ["youtube", "tiktok", "instagram", "other"] as const;
export type VideoPlatform = (typeof VIDEO_PLATFORMS)[number];

const HOSTS: Record<Exclude<VideoPlatform, "other">, string[]> = {
  youtube: ["youtube.com", "youtu.be"],
  tiktok: ["tiktok.com"],
  instagram: ["instagram.com", "instagr.am"],
};

/** The platform a link belongs to, from its host name ("other" when unknown). */
export function detectVideoPlatform(url: string): VideoPlatform {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "other";
  }
  for (const [platform, hosts] of Object.entries(HOSTS)) {
    if (hosts.some((h) => host === h || host.endsWith(`.${h}`))) return platform as VideoPlatform;
  }
  return "other";
}

export function isVideoPlatform(value: unknown): value is VideoPlatform {
  return (VIDEO_PLATFORMS as readonly unknown[]).includes(value);
}
