import { getTranslations } from "next-intl/server";

import { Container } from "@/components/ui/Container";

/**
 * Editorial two-column frame for auth pages: a quiet typographic panel on the
 * left (desktop only) and the form on the right.
 */
export async function AuthShell({
  eyebrow,
  title,
  intro,
  footer,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = await getTranslations("Auth");

  return (
    <Container className="grid min-h-[calc(100dvh-4rem)] gap-16 py-16 lg:grid-cols-12 lg:gap-12 lg:py-0">
      <aside className="relative hidden border-r border-line lg:col-span-6 lg:flex lg:items-end lg:pr-12 lg:pb-20">
        <blockquote className="max-w-md border-l-2 border-accent pl-6 text-h1 text-fg-muted">
          {t("asideQuote")}
        </blockquote>
      </aside>

      <section className="flex flex-col justify-center lg:col-span-5 lg:col-start-8 lg:py-20">
        <div className="mx-auto flex w-full max-w-md flex-col gap-10 lg:mx-0">
          <header className="flex flex-col gap-4">
            <p className="eyebrow text-accent">{eyebrow}</p>
            <h1 className="text-h1">{title}</h1>
            {intro ? <p className="leading-relaxed text-fg-muted">{intro}</p> : null}
          </header>
          {children}
          {footer ? (
            <div className="border-t border-line pt-6 text-sm text-fg-muted">{footer}</div>
          ) : null}
        </div>
      </section>
    </Container>
  );
}
