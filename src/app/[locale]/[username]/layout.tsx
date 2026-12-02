import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { ProfileHeader } from "@/features/profiles/components/ProfileHeader";
import { ProfileNav } from "@/features/profiles/components/ProfileNav";
import { ProfileStatsInline } from "@/features/profiles/components/ProfileStatsInline";
import { loadProfile } from "@/features/profiles/load";
import { getProfileStats } from "@/features/profiles/queries";
import { isFollowing } from "@/features/social/queries";
import type { Locale } from "@/i18n/routing";

/**
 * Shared shell for every profile section (Letterboxd-style): header with
 * identity, actions and counters, then the secondary navigation.
 */
export default async function ProfileLayout({
  params,
  children,
}: LayoutProps<"/[locale]/[username]">) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  // The profile and the signed-in user load together, then the counters and
  // the follow state together (each step is a database round trip).
  const [profile, viewer] = await Promise.all([loadProfile(username), getCurrentUser()]);
  if (!profile) notFound();

  const [stats, following] = await Promise.all([
    getProfileStats(profile.id),
    isFollowing(viewer?.id, profile.id),
  ]);

  return (
    <>
      <div className="border-b border-line bg-surface lg:bg-surface/30">
        <Container>
          <ProfileHeader
            profile={profile}
            stats={stats}
            viewerId={viewer?.id ?? null}
            following={following}
          />
          <ProfileNav username={profile.username} />
        </Container>
      </div>
      {children}
      <Container>
        <ProfileStatsInline username={profile.username} stats={stats} />
      </Container>
    </>
  );
}
