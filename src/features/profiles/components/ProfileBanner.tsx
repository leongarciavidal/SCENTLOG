import Image from "next/image";
import { getTranslations } from "next-intl/server";

import { toneFor } from "@/features/lists/tones";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { bannerUrl } from "../banner";

/**
 * Wide image across the top of a profile, behind the profile photo.
 * Without a banner, a short band in a tone of the SCENTLOG palette.
 * Only the owner sees the small control that leads to the editor.
 */
export async function ProfileBanner({
  username,
  path,
  x,
  y,
  isOwn,
}: {
  username: string;
  path: string | null;
  x: number;
  y: number;
  isOwn: boolean;
}) {
  const t = await getTranslations("Banner");
  const url = bannerUrl(path);

  return (
    <div
      className={cn(
        "relative -mx-4 overflow-hidden border-b border-rule sm:mx-0 sm:mt-6 sm:border",
        url
          ? // Height follows the real width: 5:2 edge to edge on phones, 3:1 inside
            // the page margins from tablets up, never taller than 300px.
            "h-[40vw] max-h-[300px] sm:h-[calc((100vw-3rem)/3)] lg:h-[calc((100vw-4rem)/3)]"
          : "h-24 sm:h-32",
      )}
      // The tone also shows while the photo loads.
      style={{ backgroundColor: toneFor(username) }}
    >
      {url ? (
        <Image
          src={url}
          alt=""
          fill
          sizes="(min-width: 1200px) 1136px, (min-width: 640px) calc(100vw - 48px), 100vw"
          preload
          // Local Supabase (127.0.0.1) is blocked by the optimiser; dev only.
          unoptimized={/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(url)}
          className="object-cover"
          style={{ objectPosition: `${x}% ${y}%` }}
        />
      ) : null}
      {isOwn ? (
        <Link
          href="/settings/profile#banner"
          aria-label={url ? t("editOnProfile") : t("addOnProfile")}
          title={url ? t("editOnProfile") : t("addOnProfile")}
          className="absolute right-3 bottom-3 flex size-8 items-center justify-center rounded-sm bg-canvas/70 text-fg-muted backdrop-blur-sm transition-colors hover:bg-canvas hover:text-fg"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-4"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
        </Link>
      ) : null}
    </div>
  );
}
