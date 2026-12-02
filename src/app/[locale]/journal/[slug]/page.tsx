import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceGrid } from "@/components/fragrance/FragranceGrid";
import { Container } from "@/components/ui/Container";
import { slugForCategory } from "@/features/journal/categories";
import { ArticleCard, DemoBadge, pick } from "@/features/journal/components/ArticleCard";
import { getArticleBySlug, getRelatedArticles } from "@/features/journal/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";
import { alternatesFor, openGraphFor } from "@/lib/seo";

type Props = PageProps<"/[locale]/journal/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return {};
  const title = pick(article, "title", locale);
  const description = pick(article, "excerpt", locale) || undefined;
  const live = article.status === "published" && !article.is_demo;
  return {
    title,
    description,
    alternates: alternatesFor(locale, `/journal/${slug}`),
    openGraph: {
      ...openGraphFor(locale, { title, description }),
      type: "article",
      publishedTime: article.published_at ?? undefined,
      modifiedTime: article.updated_at,
    },
    // Drafts (admin preview) and demo stories never reach search engines.
    robots: live ? undefined : { index: false, follow: false },
  };
}

/** Plain text with blank lines between paragraphs. */
function paragraphs(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export default async function ArticlePage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);

  // RLS only returns unpublished stories to admins, who see them as a preview.
  const article = await getArticleBySlug(slug);
  if (!article) notFound();

  const [t, format, related] = await Promise.all([
    getTranslations("Journal"),
    getFormatter(),
    article.status === "published" ? getRelatedArticles(article) : Promise.resolve([]),
  ]);

  const title = pick(article, "title", locale);
  const excerpt = pick(article, "excerpt", locale);
  const body = pick(article, "body", locale);
  const fragrances = article.fragrances.map((l) => l.fragrance).filter((f) => f !== null);
  const brands = article.brands.map((l) => l.brand).filter((b) => b !== null);
  const date = article.published_at ? new Date(article.published_at) : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: title,
    description: excerpt || undefined,
    datePublished: article.published_at ?? undefined,
    dateModified: article.updated_at,
    inLanguage: locale,
    mainEntityOfPage: `${siteUrl}/${locale}/journal/${article.slug}`,
    image: [`${siteUrl}/${locale}/opengraph-image`],
    author: { "@type": "Organization", name: "SCENTLOG", url: siteUrl },
    publisher: { "@type": "Organization", name: "SCENTLOG", url: siteUrl },
    isBasedOn: article.source_url ?? undefined,
    about: [
      ...brands.map((b) => ({ "@type": "Brand", name: b.name })),
      ...fragrances.map((f) => ({ "@type": "Product", name: `${f.brand.name} ${f.name}` })),
    ],
  };

  return (
    <>
      {article.status === "published" && !article.is_demo ? (
        <script
          type="application/ld+json"
          // JSON.stringify output with "<" escaped cannot break out of the tag.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      ) : null}

      {article.status !== "published" ? (
        <p
          role="status"
          className="border-b border-line bg-surface px-5 py-3 text-center text-sm text-fg-muted"
        >
          {t("previewNotice", { status: t(`statuses.${article.status}`) })}{" "}
          <Link href={`/admin/journal/${article.id}`} className="link-underline">
            {t("editInAdmin")}
          </Link>
        </p>
      ) : null}

      <article>
        <Container className="py-10 sm:py-14">
          <div className="mx-auto flex max-w-3xl flex-col gap-6">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-fg-faint">
              {article.is_demo ? <DemoBadge /> : null}
              <Link
                href={`/journal?category=${slugForCategory(article.category)}`}
                className="font-semibold tracking-[0.14em] text-accent uppercase hover:text-accent-hover"
              >
                {t(`categories.${article.category}`)}
              </Link>
              {date ? (
                <time dateTime={date.toISOString()}>
                  {format.dateTime(date, { dateStyle: "long" })}
                </time>
              ) : null}
            </p>
            <h1 className="font-serif text-h1 text-balance">{title}</h1>
            {excerpt ? (
              <p className="font-serif text-h3 leading-snug text-fg-muted">{excerpt}</p>
            ) : null}

            <div className="flex flex-col gap-5 border-t border-line pt-6 text-base leading-relaxed text-fg/90">
              {paragraphs(body).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            {article.source_name && article.source_url ? (
              <p className="rounded-md border border-line bg-surface px-4 py-3 text-sm text-fg-muted">
                {t("sourceLabel")}{" "}
                <a
                  href={article.source_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="link-underline text-fg"
                >
                  {article.source_name} ↗
                </a>
                <span className="mt-1 block text-xs text-fg-faint">{t("sourceNote")}</span>
              </p>
            ) : null}
            {article.ai_assisted ? <p className="text-xs text-fg-faint">{t("aiNote")}</p> : null}

            {brands.length > 0 ? (
              <div className="flex flex-col gap-3">
                <h2 className="section-title">{t("houses")}</h2>
                <ul className="flex flex-wrap gap-2">
                  {brands.map((b) => (
                    <li key={b.id}>
                      <Link
                        href={`/brands/${b.slug}`}
                        className="inline-block rounded-sm border border-line-strong px-3 py-1.5 text-sm text-fg-muted hover:border-accent hover:text-fg"
                      >
                        {b.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </Container>

        {fragrances.length > 0 ? (
          <Container className="pb-10 sm:pb-14">
            <h2 className="section-title mb-5 border-b border-line pb-3">{t("fragrances")}</h2>
            <FragranceGrid items={fragrances} />
          </Container>
        ) : null}
      </article>

      {related.length > 0 ? (
        <section aria-labelledby="related-title" className="border-t border-line">
          <Container className="py-10 sm:py-12">
            <div className="mb-6 flex items-end justify-between gap-4 border-b border-line pb-3">
              <h2 id="related-title" className="section-title">
                {t("related")}
              </h2>
              <Link href="/journal" className="text-xs text-fg-faint hover:text-fg">
                {t("viewAll")} →
              </Link>
            </div>
            <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((a) => (
                <li key={a.id}>
                  <ArticleCard article={a} locale={locale} />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}
    </>
  );
}
