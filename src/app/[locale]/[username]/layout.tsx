import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { ProfileHeader } from "@/features/profiles/components/ProfileHeader";
import { ProfileNav } from "@/features/profiles/components/ProfileNav";
import { loadProfile } from "@/features/profiles/load";
import { getProfileStats } from "@/features/profiles/queries";
import { isFollowing } from "@/features/social/queries";
import type { Locale } from "@/i18n/routing";

/**
 * Shared shell for every profile section (Letterboxd-style): identity and
 * actions on the left, section navigation at the top right, counters below.
 */
export default async function ProfileLayout({
  params,
  children,
}: LayoutProps<"/[locale]/[username]">) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const [viewer, stats] = await Promise.all([getCurrentUser(), getProfileStats(profile.id)]);
  const following = await isFollowing(viewer?.id, profile.id);

  return (
    <>
      <div className="border-b border-line bg-surface/30">
        <Container>
          <ProfileHeader
            profile={profile}
            stats={stats}
            viewerId={viewer?.id ?? null}
            following={following}
            nav={<ProfileNav username={profile.username} />}
          />
        </Container>
      </div>
      {children}
    </>
  );
}
