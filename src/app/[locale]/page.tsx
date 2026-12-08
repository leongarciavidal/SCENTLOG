import { DemoBadge } from "@/components/demo/DemoBadge";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentProfile } from "@/features/auth/session";
import { getFeaturedFragrances, getRandomFragrance } from "@/features/fragrances/queries";
import { QuickLogButton } from "@/features/quicklog/components/QuickLogButton";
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

  const [t, format, fragrances, reviews, journal, randomLead, profile] = await Promise.all([
    getTranslations("Home"),
    getFormatter(),
    getFeaturedFragrances(11),
    getRecentReviews(3),
    getJournalHighlights(4),
    // Hero: a different fragrance from the whole catalogue on every visit.
    getRandomFragrance(),
    getCurrentProfile(),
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
      {/* ------------------------------------------------------------- Masthead */}
      <section data-glow className="relative isolate overflow-hidden border-b border-line">
        {/* A halo of brass "vapour" that drifts after the cursor (desktop only). */}
        <div aria-hidden="true" className="vapour -z-10" />
        <Container className="grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-12 lg:gap-0 lg:py-20">
          <div className="flex flex-col gap-8 lg:col-span-7 lg:pr-12">
            <p className="rise eyebrow text-accent">{t("heroEyebrow")}</p>
            <h1
              className="rise -mt-4 max-w-2xl text-display text-balance"
              style={{ "--i": 1 } as React.CSSProperties}
            >
              {t.rich("heroTitle", {
                em: (chunks) => <em className="text-accent not-italic">{chunks}</em>,
              })}
            </h1>
            <div
              className="rise flex flex-col items-start gap-6"
              style={{ "--i": 2 } as React.CSSProperties}
            >
              <p className="max-w-lg text-[1.0625rem] leading-relaxed text-fg-muted">
                {t("heroBody")}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {profile ? <QuickLogButton signedIn variant="hero" /> : null}
                <Link
                  href="/fragrances"
                  className={buttonClasses(profile ? "secondary" : "primary", "group h-11 px-5")}
                >
                  {t("heroCta")}
                  <span
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  >
                    →
                  </span>
                </Link>
              </div>
            </div>
          </div>

          {lead ? (
            <div
              className="rise mx-auto w-full max-w-xs lg:col-span-4 lg:col-start-9 lg:max-w-none"
              style={{ "--i": 3 } as React.CSSProperties}
            >
              <p className="eyebrow mb-4 flex items-center gap-2">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                {t("leadLabel")}
              </p>
              <FragranceCard fragrance={lead} size="large" priority morph />
            </div>
          ) : null}
        </Container>
      </section>

      {/* -------------------------------------------------------------- Pillars */}
      <section aria-labelledby="pillars-title" className="border-b border-line">
        <Container className="py-10 sm:py-14">
          <h2 id="pillars-title" className="section-title mb-8">
            {t("pillarsTitle")}
          </h2>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map((key, index) => (
              <li
                key={key}
                className="reveal flex flex-col gap-3 border-t border-line py-6 sm:pr-8 lg:border-t-0 lg:border-l lg:py-0 lg:pl-6 lg:first:border-l-0 lg:first:pl-0"
              >
                <span className="numeral text-secondary text-accent">0{index + 1}</span>
                <h3 className="text-h3">{t(`pillars.${key}.title`)}</h3>
                <p className="max-w-xs text-secondary leading-relaxed text-fg-muted">
                  {t(`pillars.${key}.body`)}
                </p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* ------------------------------------------------------------ Catalogue */}
      <section id="catalogue" aria-labelledby="catalogue-title" className="scroll-mt-16">
        <Container className="py-12 sm:py-16">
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
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-7">
              {rest.map((fragrance) => (
                <FragranceCard key={fragrance.id} fragrance={fragrance} morph className="reveal" />
              ))}
            </div>
          ) : null}

          {items.length > 0 ? (
            <Link
              href="/fragrances"
              className="link-underline mt-10 inline-block text-sm font-medium text-fg-muted"
            >
              {t("viewAll")} →
            </Link>
          ) : null}
        </Container>
      </section>

      {/* -------------------------------------------------------------- Journal */}
      <JournalHomeSection locale={locale} highlights={journal} />

      {/* -------------------------------------------------------------- Reviews */}
      <section id="reviews" aria-labelledby="reviews-title" className="band scroll-mt-16">
        <Container className="py-14 sm:py-20">
          <SectionHeading
            eyebrow={t("reviewsEyebrow")}
            title={t("reviewsTitle")}
            id="reviews-title"
          />

          {reviews.status === "ok" && reviews.data.length === 0 ? (
            <EmptyState>{t("reviewsEmpty")}</EmptyState>
          ) : null}

          {reviews.status === "ok" && reviews.data.length > 0 ? (
            <ul className="grid md:grid-cols-2 lg:grid-cols-3">
              {reviews.data.map((review) => (
                <li
                  key={review.id}
                  className="reveal flex flex-col gap-4 border-t border-line py-8 md:pr-8 lg:border-t-0 lg:border-l lg:py-0 lg:pl-8 lg:first:border-l-0 lg:first:pl-0"
                >
                  <ReviewText
                    reviewId={review.id}
                    body={review.body}
                    language={review.language}
                    translations={review.translations}
                    className="line-clamp-6 text-body leading-relaxed text-fg"
                  />
                  <div className="mt-auto flex flex-col gap-1 border-t border-line pt-3">
                    <p className="eyebrow">{review.fragrance.brand.name}</p>
                    <h3 className="text-h3">
                      <Link href={`/reviews/${review.id}`} className="hover:text-accent">
                        {review.fragrance.name}
                      </Link>
                    </h3>
                    <p className="folio flex flex-wrap items-center gap-1.5">
                      {t("reviewBy", { username: review.author.username })}
                      {review.author.is_demo ? <DemoBadge /> : null} ·{" "}
                      {format.dateTime(new Date(review.created_at), { dateStyle: "medium" })}
                    </p>
                  </div>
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
    <div className="reveal rule-title mb-8 items-end">
      <div className="flex flex-col gap-2">
        <p className="eyebrow">{eyebrow}</p>
        <h2 id={id} className="text-h2">
          {title}
        </h2>
      </div>
      {aside ? <p className="folio shrink-0">{aside}</p> : null}
    </div>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="max-w-lg text-h3 text-fg-muted">{children}</p>;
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
