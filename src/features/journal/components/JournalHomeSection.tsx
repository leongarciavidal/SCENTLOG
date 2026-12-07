import { getTranslations } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";

import type { getJournalHighlights } from "../queries";
import { ArticleCard } from "./ArticleCard";

/** "SCENTLOG JOURNAL" on the homepage. Hidden until something is published. */
export async function JournalHomeSection({
  locale,
  highlights,
}: {
  locale: string;
  /** Loaded by the page in parallel with its other data. */
  highlights: Awaited<ReturnType<typeof getJournalHighlights>>;
}) {
  const t = await getTranslations("Journal");
  const { featured, others } = highlights;
  if (!featured) return null;

  return (
    <section aria-labelledby="journal-title">
      <Container className="py-12 sm:py-16">
        <div className="reveal rule-title mb-10">
          <div className="flex flex-col gap-2">
            <p className="eyebrow">{t("eyebrow")}</p>
            <h2 id="journal-title" className="text-h1">
              {t("homeTitle")}
            </h2>
          </div>
          <Link href="/journal" className="eyebrow shrink-0 hover:text-accent">
            {t("viewAll")} →
          </Link>
        </div>

        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="reveal lg:col-span-7">
            <ArticleCard article={featured} locale={locale} variant="featured" />
          </div>
          {others.length > 0 ? (
            <ul className="flex flex-col gap-6 lg:col-span-5">
              {others.map((article) => (
                <li key={article.id} className="reveal border-b border-rule pb-6 last:border-0">
                  <ArticleCard article={article} locale={locale} variant="row" />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
