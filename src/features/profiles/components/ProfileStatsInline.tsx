import { getFormatter, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";

import type { ProfileStats } from "../queries";
import { PROFILE_STATS } from "./ProfileHeader";

/**
 * Phones and tablets only: the profile counters as one discreet line of
 * text ("24 colección · 24 este año · …") at the end of the page.
 */
export async function ProfileStatsInline({
  username,
  stats,
}: {
  username: string;
  stats: ProfileStats;
}) {
  const [t, ts, format] = await Promise.all([
    getTranslations("Profile"),
    getTranslations("ProfileStats"),
    getFormatter(),
  ]);
  return (
    <section aria-labelledby="profile-stats-inline" className="border-t border-line py-6 lg:hidden">
      <h2 id="profile-stats-inline" className="section-title mb-3">
        {t("statsTitle")}
      </h2>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-fg-faint">
        {PROFILE_STATS.map(({ key, path }) => (
          <li key={key}>
            <Link href={`/${username}${path}`} className="hover:text-fg">
              <span className="font-semibold text-fg-muted tabular-nums">
                {format.number(stats[key])}
              </span>{" "}
              <span className="lowercase">{ts(key)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
