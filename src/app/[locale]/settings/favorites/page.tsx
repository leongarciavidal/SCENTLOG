import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { requireUser } from "@/features/auth/session";
import { FavoritesPicker } from "@/features/diary/components/FavoritesPicker";
import { getFavoriteCandidates } from "@/features/diary/queries";
import { getProfileFavorites } from "@/features/profiles/queries";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/settings/favorites">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Favorites" });
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function FavoritesPage({ params }: PageProps<"/[locale]/settings/favorites">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const user = await requireUser(locale, `/${locale}/settings/favorites`);

  const [t, candidates, favorites] = await Promise.all([
    getTranslations("Favorites"),
    getFavoriteCandidates(user.id),
    getProfileFavorites(user.id),
  ]);
  const current = [1, 2, 3, 4].map((p) => {
    const f = favorites.find((fav) => fav.position === p)?.fragrance;
    return f ? { id: f.id, name: f.name, concentration: f.concentration, brand: f.brand } : null;
  });

  return (
    <Container className="py-10 sm:py-12">
      <div className="max-w-2xl">
        <header className="mb-8 flex flex-col gap-4 border-b border-line pb-6">
          <p className="eyebrow text-accent">{t("eyebrow")}</p>
          <h1 className="font-serif text-h1">{t("title")}</h1>
          <p className="leading-relaxed text-fg-muted">{t("intro")}</p>
        </header>
        <FavoritesPicker initial={current} collection={candidates} />
      </div>
    </Container>
  );
}
