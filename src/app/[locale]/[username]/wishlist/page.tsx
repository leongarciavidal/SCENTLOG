import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { RemoveEntryButton } from "@/features/diary/components/RemoveEntryButton";
import { getEntriesByStatus } from "@/features/diary/queries";
import { ProfileEmpty } from "@/features/profiles/components/ProfileSection";
import { loadProfile } from "@/features/profiles/load";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/[username]/wishlist">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Wishlist" });
  return { title: t("metaTitle", { name: profile.display_name || profile.username }) };
}

export default async function WishlistPage({ params }: Props) {
  const { locale, username } = await params;
  setRequestLocale(locale as Locale);
  const profile = await loadProfile(username);
  if (!profile) notFound();

  const [t, format, viewer, entries] = await Promise.all([
    getTranslations("Wishlist"),
    getFormatter(),
    getCurrentUser(),
    getEntriesByStatus(profile.id, "wishlist"),
  ]);
  const isOwn = viewer?.id === profile.id;

  return (
    <Container className="flex flex-col gap-8 py-10">
      <h2 className="section-title border-b border-line pb-5">
        {t("count", { count: entries.length })}
      </h2>
      {entries.length === 0 ? (
        <div className="flex flex-col items-start gap-5">
          <ProfileEmpty>{isOwn ? t("emptyOwn") : t("empty")}</ProfileEmpty>
          {isOwn ? (
            <Link href="/fragrances" className={buttonClasses("secondary")}>
              {t("browse")}
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-x-3 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
          {entries.map((entry) => (
            <FragranceCard
              key={entry.id}
              fragrance={entry.fragrance}
              meta={
                <span className="flex flex-col gap-1.5 text-xs text-fg-faint">
                  <time dateTime={entry.added_on}>
                    {t("added", {
                      date: format.dateTime(new Date(`${entry.added_on}T00:00:00Z`), {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      }),
                    })}
                  </time>
                  {entry.is_private ? <span className="text-accent">{t("private")}</span> : null}
                  {isOwn ? (
                    <RemoveEntryButton
                      fragranceId={entry.fragrance.id}
                      label={`${entry.fragrance.brand.name} ${entry.fragrance.name}`}
                    />
                  ) : null}
                </span>
              }
            />
          ))}
        </div>
      )}
    </Container>
  );
}
