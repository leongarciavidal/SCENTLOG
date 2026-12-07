import { getFormatter, getTranslations } from "next-intl/server";

import { Container } from "@/components/ui/Container";

import { legalConfig } from "./config";
import { getLegalDocument, type LegalDoc } from "./content";

export async function LegalPage({ doc, locale }: { doc: LegalDoc; locale: string }) {
  const document = getLegalDocument(doc, locale);
  const [t, format] = await Promise.all([getTranslations("Legal"), getFormatter()]);

  return (
    <Container className="py-10 sm:py-12">
      <article className="max-w-2xl">
        <header className="mb-8 flex flex-col gap-4 border-b border-rule pb-6">
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 className="font-serif text-h1">{document.title}</h1>
          <p className="text-xs text-fg-faint">
            {t("updated", {
              date: format.dateTime(new Date(legalConfig.updated), { dateStyle: "long" }),
            })}
          </p>
          <p className="leading-relaxed text-fg-muted">{document.intro}</p>
        </header>
        <div className="flex flex-col gap-10">
          {document.sections.map((section) => (
            <section key={section.heading} className="flex flex-col gap-3">
              <h2 className="font-serif text-h3">{section.heading}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="leading-relaxed text-fg-muted">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>
      </article>
    </Container>
  );
}
