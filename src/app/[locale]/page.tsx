import { DemoBadge } from "@/components/demo/DemoBadge";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getFeaturedFragrances, getRandomFragrance } from "@/features/fragrances/queries";
import type { Metadata } from "next";

import { JournalHomeSection } from "@/features/journal/components/JournalHomeSection";
import { getJournalHighlights } from "@/features/journal/queries";
import { getRecentReviews } from "@/features/reviews/queries";
import { ReviewText } from "@/features/translations/components/ReviewText";
import { Link } from "@/i18n/navigation";
import { alternatesFor } from "@/lib/seo";
import type { QueryResult } from "@/lib/result";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  return { alternates: alternatesFor(locale, "") };
}

const PILLARS = ["log", "rate", "collect", "follow"] as const;

export default async function HomePage({ params, searchParams }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as "en" | "es");

  const [t, format, fragrances, reviews, journal, randomLead] = await Promise.all([
    getTranslations("Home"),
    getFormatter(),
    getFeaturedFragrances(11),
    getRecentReviews(3),
    getJournalHighlights(4),
    // Hero: a different fragrance from the whole catalogue on every visit.
    getRandomFragrance(),
  ]);

  const items = fragrances.status === "ok" ? fragrances.data.items : [];
  const accountDeleted = (await searchParams).accountDeleted === "1";
  const ta = accountDeleted ? await getTranslations("Account") : null;
  const lead = randomLead ?? items[0] ?? null;
  // The grid keeps the most logged fragrances (without the hero, if it is one).
  const rest = items.filter((f) => f.id !== lead?.id).slice(0, 10);

  return (
    <>
      {ta ? (
        <p
          role="status"
          className="border-b border-line bg-surface px-5 py-3 text-center text-sm text-fg-muted"
        >
          {ta("deleted")}
        </p>
      ) : null}
      {/* ------------------------------------------------------------------ Hero */}
      <section className="border-b border-line">
        <Container className="grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col gap-8 lg:col-span-7">
            <div className="flex flex-col gap-5">
              <p className="eyebrow text-accent">{t("heroEyebrow")}</p>
              <h1 className="font-serif text-display text-balance">
                {t.rich("heroTitle", {
                  em: (chunks) => <em className="text-fg-muted">{chunks}</em>,
                })}
              </h1>
            </div>
            <p className="max-w-md text-base leading-relaxed text-fg-muted">{t("heroBody")}</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/fragrances" className={buttonClasses("primary", "group")}>
                {t("heroCta")}
                <span
                  aria-hidden="true"
                  className="transition-transform duration-150 group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
            </div>
          </div>

          {lead ? (
            <div className="mx-auto w-full max-w-sm lg:col-span-5 lg:max-w-none lg:pl-8">
              <FragranceCard fragrance={lead} size="large" priority />
            </div>
          ) : null}
        </Container>
      </section>

      {/* -------------------------------------------------------------- Pillars */}
      <section aria-labelledby="pillars-title" className="border-b border-line">
        <Container className="py-10 sm:py-12">
          <h2 id="pillars-title" className="eyebrow mb-8">
            {t("pillarsTitle")}
          </h2>
          <ol className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((key, index) => (
              <li
                key={key}
                className="flex flex-col gap-5 bg-canvas py-8 sm:px-8 sm:first:pl-0 lg:py-2"
              >
                <span className="text-xs text-fg-faint tabular-nums">0{index + 1}</span>
                <h3 className="font-serif text-h2">{t(`pillars.${key}.title`)}</h3>
                <p className="max-w-xs text-sm leading-relaxed text-fg-muted">
                  {t(`pillars.${key}.body`)}
                </p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* ------------------------------------------------------------ Catalogue */}
      <section id="catalogue" aria-labelledby="catalogue-title" className="scroll-mt-16">
        <Container className="py-10 sm:py-12">
          <SectionHeading
            eyebrow={t("catalogueEyebrow")}
            title={t("catalogueTitle")}
            id="catalogue-title"
            aside={
              fragrances.status === "ok" && fragrances.data.total > 0
                ? t("catalogueCount", { count: fragrances.data.total })
                : undefined
            }
          />

          <StatusNotice result={fragrances} />

          {fragrances.status === "ok" && items.length === 0 ? (
            <EmptyState>{t("catalogueEmpty")}</EmptyState>
          ) : null}

          {rest.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
              {rest.map((fragrance) => (
                <FragranceCard key={fragrance.id} fragrance={fragrance} />
              ))}
            </div>
          ) : null}

          {items.length > 0 ? (
            <Link
              href="/fragrances"
              className="link-underline mt-8 inline-block text-sm text-fg-muted"
            >
              {t("viewAll")} →
            </Link>
          ) : null}
        </Container>
      </section>

      {/* -------------------------------------------------------------- Journal */}
      <JournalHomeSection locale={locale} highlights={journal} />

      {/* -------------------------------------------------------------- Reviews */}
      <section
        id="reviews"
        aria-labelledby="reviews-title"
        className="scroll-mt-16 border-t border-line"
      >
        <Container className="py-10 sm:py-12">
          <SectionHeading
            eyebrow={t("reviewsEyebrow")}
            title={t("reviewsTitle")}
            id="reviews-title"
          />

          {reviews.status === "ok" && reviews.data.length === 0 ? (
            <EmptyState>{t("reviewsEmpty")}</EmptyState>
          ) : null}

          {reviews.status === "ok" && reviews.data.length > 0 ? (
            <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {reviews.data.map((review) => (
                <li
                  key={review.id}
                  className="flex flex-col gap-3 rounded-md border border-line bg-surface p-5"
                >
                  <p className="eyebrow">{review.fragrance.brand.name}</p>
                  <h3 className="font-serif text-h3">
                    <Link href={`/reviews/${review.id}`} className="hover:text-accent">
                      {review.fragrance.name}
                    </Link>
                  </h3>
                  <ReviewText
                    reviewId={review.id}
                    body={review.body}
                    language={review.language}
                    translations={review.translations}
                    className="line-clamp-5 text-sm leading-relaxed text-fg-muted"
                  />
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-fg-faint">
                    {t("reviewBy", { username: review.author.username })}
                    {review.author.is_demo ? <DemoBadge /> : null} ·{" "}
                    {format.dateTime(new Date(review.created_at), { dateStyle: "medium" })}
                  </p>
                </li>
              ))}
            </ul>
          ) : null}
        </Container>
      </section>
    </>
  );
}

function SectionHeading({
  eyebrow,
  title,
  id,
  aside,
}: {
  eyebrow: string;
  title: string;
  id: string;
  aside?: string;
}) {
  return (
    <div className="mb-8 flex items-end justify-between gap-6 border-b border-line pb-4">
      <div className="flex flex-col gap-4">
        <p className="eyebrow">{eyebrow}</p>
        <h2 id={id} className="font-serif text-h2">
          {title}
        </h2>
      </div>
      {aside ? <p className="shrink-0 text-sm text-fg-faint tabular-nums">{aside}</p> : null}
    </div>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="max-w-lg font-serif text-h3 text-fg-muted italic">{children}</p>;
}

async function StatusNotice({ result }: { result: QueryResult<unknown> }) {
  const t = await getTranslations("Home");

  if (result.status === "unconfigured") {
    // Developer hint only; production builds always have Supabase configured.
    if (process.env.NODE_ENV !== "development") return null;
    return (
      <p role="status" className="mb-8 border-l border-accent pl-4 text-sm text-fg-muted">
        {t("notConfigured")}
      </p>
    );
  }

  if (result.status === "error") {
    return (
      <p role="alert" className="mb-8 border-l border-danger pl-4 text-sm text-fg-muted">
        {t("loadError")}
      </p>
    );
  }

  return null;
}
