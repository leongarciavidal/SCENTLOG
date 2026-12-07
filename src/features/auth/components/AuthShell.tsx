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
      <aside className="relative hidden flex-col justify-between border-r border-rule lg:col-span-6 lg:flex lg:pt-20 lg:pr-12 lg:pb-20">
        <span aria-hidden="true" className="font-serif text-[9rem] leading-[0.6] text-accent">
          &ldquo;
        </span>
        <blockquote className="relative max-w-md font-serif text-[2.75rem] leading-[1.08] text-fg italic">
          {t("asideQuote")}
        </blockquote>
      </aside>

      <section className="flex flex-col justify-center lg:col-span-5 lg:col-start-8 lg:py-20">
        <div className="mx-auto flex w-full max-w-md flex-col gap-10 lg:mx-0">
          <header className="flex flex-col gap-4">
            <p className="eyebrow text-accent">{eyebrow}</p>
            <h1 className="font-serif text-h1">{title}</h1>
            {intro ? <p className="leading-relaxed text-fg-muted">{intro}</p> : null}
          </header>
          {children}
          {footer ? (
            <div className="border-t border-rule pt-6 text-sm text-fg-muted">{footer}</div>
          ) : null}
        </div>
      </section>
    </Container>
  );
}
