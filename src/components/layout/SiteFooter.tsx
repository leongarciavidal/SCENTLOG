import { useTranslations } from "next-intl";

import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";

import { LocaleSwitcher } from "./LocaleSwitcher";
import { Wordmark } from "./Wordmark";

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
    ["/layering", tn("layering")],
    ["/rankings", tn("rankings")],
    ["/compare", tn("compare")],
    ...(showJournal ? ([["/journal", tn("journal")]] as const) : []),
  ];

  return (
    <footer className="band mt-20 border-t border-line">
      <Container className="grid gap-10 pt-12 pb-10 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col gap-3 lg:col-span-6">
          <Wordmark />
          <span className="max-w-sm text-secondary text-fg-muted">{tc("brandTagline")}</span>
        </div>
        <nav aria-label={t("explore")} className="lg:col-span-3">
          <p className="eyebrow mb-3">{t("explore")}</p>
          <ul className="flex flex-col gap-2">
            {links.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="text-secondary text-fg-muted hover:text-fg">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col gap-4 text-meta text-fg-faint lg:col-span-3 lg:items-end lg:text-right">
          <LocaleSwitcher />
          <nav aria-label={tl("eyebrow")} className="flex gap-4">
            {(["privacy", "terms", "cookies"] as const).map((doc) => (
              <Link key={doc} href={`/${doc}`} className="link-underline">
                {tl(doc)}
              </Link>
            ))}
          </nav>
        </div>
      </Container>
      <Container className="pb-6">
        <div className="border-t border-line pt-5">
          <p className="folio">
            {t("rights", { year: new Date().getFullYear() })} — {t("note")}
          </p>
        </div>
      </Container>
    </footer>
  );
}
