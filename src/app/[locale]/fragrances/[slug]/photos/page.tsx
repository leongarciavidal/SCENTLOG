import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { Pagination } from "@/components/ui/Pagination";
import { getFragranceBySlug } from "@/features/fragrances/queries";
import { CommunityPhotos } from "@/features/reviews/components/CommunityPhotos";
import { getFragrancePhotos } from "@/features/reviews/queries";
import { Link } from "@/i18n/navigation";
import { alternatesFor } from "@/lib/seo";

const PER_PAGE = 36;

type Props = PageProps<"/[locale]/fragrances/[slug]/photos">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const fragrance = await getFragranceBySlug(slug);
  if (!fragrance) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "ReviewPhotos" });
  return {
    title: t("pageTitle", { fragrance: `${fragrance.brand.name} ${fragrance.name}` }),
    alternates: alternatesFor(locale, `/fragrances/${slug}/photos`),
  };
}

/** Every community photo of one fragrance, newest first, paginated. */
export default async function FragrancePhotosPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  const page = Math.max(1, Math.floor(Number((await searchParams).page) || 1));
  const fragrance = await getFragranceBySlug(slug);
  if (!fragrance) notFound();
  const [t, { photos, total }] = await Promise.all([
    getTranslations("ReviewPhotos"),
    getFragrancePhotos(fragrance.id, PER_PAGE, (page - 1) * PER_PAGE),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE));
  if (page > pageCount) notFound();
  const name = `${fragrance.brand.name} ${fragrance.name}`;

  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <header className="flex flex-col gap-3">
        <Link
          href={`/fragrances/${slug}`}
          className="folio link-underline self-start hover:text-fg"
        >
          ← {name}
        </Link>
        <h1 className="text-h1">{t("communityTitle")}</h1>
        <p className="text-sm text-fg-muted">{t("pageIntro", { count: total, fragrance: name })}</p>
      </header>
      {photos.length > 0 ? (
        <CommunityPhotos photos={photos} fragrance={name} />
      ) : (
        <p className="text-sm text-fg-muted">{t("empty")}</p>
      )}
      <Pagination
        page={page}
        pageCount={pageCount}
        hrefForPage={(p) => `/fragrances/${slug}/photos${p > 1 ? `?page=${p}` : ""}`}
      />
    </Container>
  );
}
