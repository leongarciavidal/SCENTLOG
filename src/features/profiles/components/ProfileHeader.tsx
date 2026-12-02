import { getFormatter, getTranslations } from "next-intl/server";

import { Avatar } from "@/components/profile/Avatar";
import { buttonClasses } from "@/components/ui/Button";
import { FollowButton } from "@/features/social/components/FollowButton";
import { Link } from "@/i18n/navigation";

import type { ProfileStats } from "../queries";
import { ProfileOptions } from "./ProfileOptions";

type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  location: string | null;
  avatar_url: string | null;
  created_at: string;
};

export const PROFILE_STATS: { key: Exclude<keyof ProfileStats, "wishlist">; path: string }[] = [
  { key: "collection", path: "/collection" },
  { key: "thisYear", path: "/collection?year=current" },
  { key: "diary", path: "/diary" },
  { key: "reviews", path: "/reviews" },
  { key: "ratings", path: "/collection?sort=rating" },
  { key: "lists", path: "/lists" },
  { key: "following", path: "/following" },
  { key: "followers", path: "/followers" },
];

/**
 * Letterboxd-style header: identity on the left, counters at the top right.
 * On small screens the counters move to a quiet line at the end of the page
 * (ProfileStatsInline) so the header stays clean.
 */
export async function ProfileHeader({
  profile,
  stats,
  viewerId,
  following,
}: {
  profile: Profile;
  stats: ProfileStats;
  viewerId: string | null;
  following: boolean;
}) {
  const [t, ts, format] = await Promise.all([
    getTranslations("Profile"),
    getTranslations("ProfileStats"),
    getFormatter(),
  ]);
  const isOwn = viewerId === profile.id;
  const name = profile.display_name || profile.username;

  return (
    <div className="relative py-4 sm:py-10">
      {/* Phones: settings top left, options top right; the identity stays clean. */}
      <div className="absolute inset-x-0 top-3 flex items-start justify-between sm:hidden">
        {isOwn ? (
          <Link
            href="/settings/profile"
            aria-label={t("edit")}
            title={t("edit")}
            className="flex size-9 items-center justify-center rounded-sm text-fg-muted hover:bg-elevated hover:text-fg"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-5"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </Link>
        ) : viewerId ? (
          <FollowButton targetId={profile.id} following={following} size="small" />
        ) : (
          <span />
        )}
        <ProfileOptions username={profile.username} isOwn={isOwn} plain />
      </div>

      <div className="flex flex-col gap-7 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
        <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center sm:flex-row sm:gap-7 sm:text-left">
          <Avatar url={profile.avatar_url} name={name} size="lg" />
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 sm:items-start sm:gap-2">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 sm:justify-start">
              <h1 className="font-serif text-h2 break-words sm:text-h1">{name}</h1>
              <div className="flex items-center gap-2 max-sm:hidden">
                {isOwn ? (
                  <Link
                    href="/settings/profile"
                    className={buttonClasses("secondary", undefined, "sm")}
                  >
                    {t("edit")}
                  </Link>
                ) : viewerId ? (
                  <FollowButton targetId={profile.id} following={following} size="small" />
                ) : null}
                <ProfileOptions username={profile.username} isOwn={isOwn} />
              </div>
            </div>
            <p className="text-secondary text-fg-faint">@{profile.username}</p>
            {profile.bio ? (
              <p className="max-w-2xl text-sm leading-relaxed whitespace-pre-line text-fg-muted max-sm:order-last">
                {profile.bio}
              </p>
            ) : null}
            <p className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-fg-faint sm:justify-start">
              {profile.location ? (
                <span className="inline-flex items-center gap-1.5">
                  <svg
                    viewBox="0 0 16 16"
                    className="size-3.5"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  >
                    <path d="M8 14.5s4.5-4.2 4.5-8a4.5 4.5 0 0 0-9 0c0 3.8 4.5 8 4.5 8z" />
                    <circle cx="8" cy="6.5" r="1.6" />
                  </svg>
                  <span className="sr-only">{t("locationLabel")}: </span>
                  {profile.location}
                </span>
              ) : null}
              <span className="max-sm:hidden">
                {t("memberSince", {
                  date: format.dateTime(new Date(profile.created_at), {
                    month: "long",
                    year: "numeric",
                  }),
                })}
              </span>
            </p>
          </div>
        </div>
        <dl className="hidden lg:grid lg:w-[30rem] lg:shrink-0 lg:grid-cols-4 lg:gap-y-5 lg:pt-1">
          {PROFILE_STATS.map(({ key, path }) => (
            <div
              key={key}
              className="flex flex-col items-center text-center lg:border-l lg:border-line lg:[&:nth-child(4n+1)]:border-l-0"
            >
              <dt className="order-2 text-[0.625rem] font-semibold tracking-[0.12em] text-fg-faint uppercase">
                {ts(key)}
              </dt>
              <dd className="order-1">
                <Link
                  href={`/${profile.username}${path}`}
                  className="text-h2 font-semibold text-fg tabular-nums hover:text-accent"
                >
                  {format.number(stats[key])}
                </Link>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
