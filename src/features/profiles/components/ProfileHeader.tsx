import { DemoBadge } from "@/components/demo/DemoBadge";
import { getFormatter, getTranslations } from "next-intl/server";

import { Avatar } from "@/components/profile/Avatar";
import { buttonClasses } from "@/components/ui/Button";
import { FollowButton } from "@/features/social/components/FollowButton";
import { Link } from "@/i18n/navigation";

import type { ProfileStats } from "../queries";
import { ProfileBanner } from "./ProfileBanner";
import { ProfileOptions } from "./ProfileOptions";

type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  location: string | null;
  avatar_url: string | null;
  created_at: string;
  is_founder: boolean;
  is_demo: boolean;
  banner_path: string | null;
  banner_position_x: number;
  banner_position_y: number;
};

export const PROFILE_STATS: { key: Exclude<keyof ProfileStats, "wishlist">; path: string }[] = [
  { key: "collection", path: "/collection" },
  { key: "thisYear", path: "/collection?year=current" },
  { key: "diary", path: "/diary" },
  { key: "reviews", path: "/reviews" },
  { key: "ratings", path: "/ratings" },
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
  const [t, ts, td, format] = await Promise.all([
    getTranslations("Profile"),
    getTranslations("ProfileStats"),
    getTranslations("Demo"),
    getFormatter(),
  ]);
  const isOwn = viewerId === profile.id;
  const name = profile.display_name || profile.username;

  return (
    <div className="relative pb-4 sm:pb-10">
      <ProfileBanner
        username={profile.username}
        path={profile.banner_path}
        x={profile.banner_position_x}
        y={profile.banner_position_y}
        isOwn={isOwn}
      />
      {/* Phones: settings top left, options top right, over the banner. */}
      <div className="absolute inset-x-0 top-3 z-10 flex items-start justify-between sm:hidden">
        {isOwn ? (
          <Link
            href="/settings/profile"
            aria-label={t("edit")}
            title={t("edit")}
            className="flex size-9 items-center justify-center rounded-sm bg-canvas/70 text-fg-muted backdrop-blur-sm hover:bg-canvas hover:text-fg"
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
          {/* The photo overlaps the banner, framed in the header's own colour. */}
          <div className="relative z-10 -mt-9 shrink-0 rounded-full bg-canvas sm:-mt-16">
            <div className="rounded-full bg-surface p-1 lg:bg-surface/30">
              {profile.is_founder ? (
                <span className="relative inline-flex shrink-0" title={t("founderTitle")}>
                  <span className="rounded-full bg-gradient-to-br from-accent-hover via-accent to-accent/60 p-[3px]">
                    <span className="block rounded-full bg-surface p-[2px]">
                      <Avatar url={profile.avatar_url} name={name} size="lg" priority />
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -bottom-0.5 flex size-6 items-center justify-center rounded-full bg-accent text-canvas ring-2 ring-surface sm:size-7"
                  >
                    <svg viewBox="0 0 24 24" className="size-3.5 sm:size-4" fill="currentColor">
                      <path d="M12 2.5l2.94 6.26 6.81.83-5.02 4.7 1.3 6.76L12 17.77l-6.03 3.28 1.3-6.76-5.02-4.7 6.81-.83L12 2.5z" />
                    </svg>
                  </span>
                </span>
              ) : (
                <Avatar url={profile.avatar_url} name={name} size="lg" priority />
              )}
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 sm:items-start sm:gap-2 sm:pt-4">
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
            <p className="flex items-center gap-2 text-secondary text-fg-faint">
              @{profile.username}
              {profile.is_demo ? <DemoBadge /> : null}
              {profile.is_founder ? (
                <span
                  title={t("founderTitle")}
                  className="inline-flex items-center gap-1 rounded-sm bg-accent/15 px-1.5 py-0.5 text-[0.625rem] font-semibold tracking-[0.14em] text-accent uppercase"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="size-2.5"
                    aria-hidden="true"
                    fill="currentColor"
                  >
                    <path d="M12 2.5l2.94 6.26 6.81.83-5.02 4.7 1.3 6.76L12 17.77l-6.03 3.28 1.3-6.76-5.02-4.7 6.81-.83L12 2.5z" />
                  </svg>
                  {t("founder")}
                </span>
              ) : null}
            </p>
            {profile.bio ? (
              <p className="max-w-2xl text-sm leading-relaxed whitespace-pre-line text-fg-muted max-sm:order-last">
                {profile.bio}
              </p>
            ) : null}
            {profile.is_demo ? (
              <p className="max-w-2xl rounded-sm border border-line px-3 py-2 text-xs text-fg-muted max-sm:order-last">
                {td("profileNotice")}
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
        <dl className="hidden lg:grid lg:w-[30rem] lg:shrink-0 lg:grid-cols-4 lg:gap-y-5 lg:pt-5">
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
