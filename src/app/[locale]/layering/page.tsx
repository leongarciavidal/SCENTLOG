import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { LayeringCard } from "@/features/layering/components/LayeringCard";
import {
  getPopularLayerings,
  getRecentLayerings,
  getSavedLayerings,
  getUserLayerings,
} from "@/features/layering/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { alternatesFor } from "@/lib/seo";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/layering">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Layering" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: alternatesFor(locale, "/layering"),
  };
}

type Layerings = Awaited<ReturnType<typeof getRecentLayerings>>;

async function Shelf({ id, title, items }: { id: string; title: string; items: Layerings }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="section-title mb-6 border-b border-rule pb-3">
        {title}
      </h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((layering) => (
          <LayeringCard key={layering.id} layering={layering} />
        ))}
      </div>
    </section>
  );
}

export default async function LayeringPage({ params }: PageProps<"/[locale]/layering">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, viewer, popular, recent] = await Promise.all([
    getTranslations("Layering"),
    getCurrentUser(),
    getPopularLayerings(6),
    getRecentLayerings(12),
  ]);
  const [mine, saved] = viewer
    ? await Promise.all([getUserLayerings(viewer.id, 6), getSavedLayerings(viewer.id, 6)])
    : [[], []];

  return (
    <Container className="py-10 sm:py-12">
      <header className="mb-10 border-b border-rule pb-8">
        <div className="flex flex-col gap-4 lg:col-span-7">
          <p className="eyebrow text-accent">{t("eyebrow")}</p>
          <h1 className="text-display">{t("title")}</h1>
          <p className="max-w-xl leading-relaxed text-fg-muted">{t("intro")}</p>
          <div className="mt-2">
            {viewer ? (
              <Link href="/layering/new" className={buttonClasses("primary")}>
                + {t("new")}
              </Link>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent(`/${locale}/layering/new`)}`}
                className={buttonClasses("secondary")}
              >
                {t("signInToCreate")}
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-14">
        {viewer && mine.length > 0 ? (
          <Shelf id="mine-layerings" title={t("mine")} items={mine} />
        ) : null}
        {viewer && saved.length > 0 ? (
          <Shelf id="saved-layerings" title={t("saved")} items={saved} />
        ) : null}
        {popular.length === 0 ? (
          <p className="text-h3 text-fg-muted">{t("empty")}</p>
        ) : (
          <>
            <Shelf id="popular-layerings" title={t("popular")} items={popular} />
            <Shelf id="recent-layerings" title={t("recent")} items={recent} />
          </>
        )}
      </div>
    </Container>
  );
}
