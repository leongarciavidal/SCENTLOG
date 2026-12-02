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

const STATS: { key: Exclude<keyof ProfileStats, "wishlist">; path: string }[] = [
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
 * Letterboxd-style header: identity on the left, section navigation at the
 * top right (below the name on small screens), counters underneath.
 */
export async function ProfileHeader({
  profile,
  stats,
  viewerId,
  following,
  nav,
}: {
  profile: Profile;
  stats: ProfileStats;
  viewerId: string | null;
  following: boolean;
  nav: React.ReactNode;
}) {
  const [t, ts, format] = await Promise.all([
    getTranslations("Profile"),
    getTranslations("ProfileStats"),
    getFormatter(),
  ]);
  const isOwn = viewerId === profile.id;
  const name = profile.display_name || profile.username;

  return (
    <div className="flex flex-col gap-7 py-8 sm:py-10">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
        <div className="flex min-w-0 flex-1 gap-5 sm:items-center sm:gap-7">
          <Avatar url={profile.avatar_url} name={name} size="lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <h1 className="font-serif text-h1 break-words">{name}</h1>
              <div className="flex items-center gap-2">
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
              <p className="max-w-2xl text-sm leading-relaxed whitespace-pre-line text-fg-muted">
                {profile.bio}
              </p>
            ) : null}
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-faint">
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
              <span>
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
        <div className="min-w-0 lg:max-w-[34rem] lg:shrink-0 lg:pt-1">{nav}</div>
      </div>

      <dl className="grid grid-cols-4 gap-y-5 border-t border-line pt-6 sm:flex sm:flex-wrap">
        {STATS.map(({ key, path }) => (
          <div
            key={key}
            className="flex flex-col items-center sm:items-start sm:border-l sm:border-line sm:px-6 sm:first:border-l-0 sm:first:pl-0"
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
  );
}
