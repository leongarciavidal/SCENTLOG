import { getTranslations } from "next-intl/server";

import { isVideoPlatform } from "../video";

/**
 * Link to the video or post the list goes with. Only a link: nothing is
 * embedded or played, and the creator's site gets no referrer data.
 */
export async function ListVideoLink({
  url,
  title,
  platform,
}: {
  url: string;
  title: string | null;
  platform: string | null;
}) {
  const t = await getTranslations("Lists");
  const name = t(`platforms.${isVideoPlatform(platform) ? platform : "other"}`);
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow ugc"
      className="group flex items-center justify-between gap-4 border border-line bg-surface px-4 py-3 transition-colors hover:border-line-strong"
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="eyebrow text-accent">{t("videoOn", { platform: name })}</span>
        <span className="truncate font-serif text-lg text-fg group-hover:text-accent">
          {title || t("videoOriginal")}
        </span>
        <span className="truncate text-xs text-fg-faint">{host}</span>
      </span>
      <span aria-hidden="true" className="shrink-0 text-fg-faint group-hover:text-accent">
        ↗
      </span>
      <span className="sr-only">{t("opensNewTab")}</span>
    </a>
  );
}
