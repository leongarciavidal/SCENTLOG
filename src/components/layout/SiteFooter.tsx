import { useTranslations } from "next-intl";

import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";

import { LocaleSwitcher } from "./LocaleSwitcher";

/** `showJournal`: the Journal is listed only once it has published stories. */
export function SiteFooter({ showJournal = false }: { showJournal?: boolean }) {
  const t = useTranslations("Footer");
  const tc = useTranslations("Common");
  const tn = useTranslations("Nav");
  const tl = useTranslations("Legal");
  const links = [
    ["/discover", tn("discover")],
    ["/fragrances", tn("fragrances")],
    ["/brands", tn("brands")],
    ["/lists", tn("lists")],
    ["/rankings", tn("rankings")],
    ...(showJournal ? ([["/journal", tn("journal")]] as const) : []),
  ];

  return (
    <footer className="mt-16 border-t border-line">
      <Container className="flex flex-col gap-8 py-10 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <span className="inline-flex items-center gap-2 text-sm font-bold tracking-[0.32em] uppercase">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent" />
            Scentlog
          </span>
          <span className="font-serif text-h3 text-fg-muted italic">{tc("brandTagline")}</span>
        </div>
        <nav aria-label={t("explore")} className="flex flex-wrap gap-x-6 gap-y-2">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="text-secondary font-semibold text-fg-muted hover:text-fg"
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-3 text-xs text-fg-faint sm:items-end">
          <LocaleSwitcher />
          <nav aria-label={tl("eyebrow")} className="flex gap-4 text-xs">
            {(["privacy", "terms", "cookies"] as const).map((doc) => (
              <Link key={doc} href={`/${doc}`} className="hover:text-fg">
                {tl(doc)}
              </Link>
            ))}
          </nav>
          <p>
            {t("rights", { year: new Date().getFullYear() })} — {t("note")}
          </p>
        </div>
      </Container>
    </footer>
  );
}
