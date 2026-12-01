import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { loadProfile } from "@/features/profiles/load";
import { NetworkTabs } from "@/features/social/components/NetworkTabs";
import { PeopleList } from "@/features/social/components/PeopleList";
import { getFollowing, getFollowedIds } from "@/features/social/queries";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[username]/following">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Social" });
  return {
    title: t("followingPageTitle", { name: profile.display_name || profile.username }),
    robots: { index: false },
  };
}

export default async function Page({ params }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const [t, viewer, people] = await Promise.all([
    getTranslations("Social"),
    getCurrentUser(),
    getFollowing(profile.id),
  ]);
  const followedIds = await getFollowedIds(
    viewer?.id,
    people.map((p) => p.id),
  );

  return (
    <Container className="py-10">
      <div className="flex max-w-3xl flex-col gap-6">
        <NetworkTabs username={profile.username} active="following" />
        <div>
          {people.length === 0 ? (
            <p className="font-serif text-h3 text-fg-muted italic">{t("emptyFollowing")}</p>
          ) : (
            <PeopleList people={people} viewerId={viewer?.id ?? null} followedIds={followedIds} />
          )}
        </div>
      </div>
    </Container>
  );
}
