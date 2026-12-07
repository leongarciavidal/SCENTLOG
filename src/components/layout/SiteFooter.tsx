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
    <footer className="inverse mt-24">
      <Container className="grid gap-10 pt-14 pb-10 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col gap-3 lg:col-span-6">
          <span className="font-serif text-[clamp(3rem,9vw,6.5rem)] leading-[0.85] tracking-[-0.02em]">
            Scent<span className="italic">log</span>
            <span aria-hidden="true" className="text-accent">
              .
            </span>
          </span>
          <span className="max-w-sm font-serif text-h3 text-fg-muted italic">
            {tc("brandTagline")}
          </span>
        </div>
        <nav aria-label={t("explore")} className="lg:col-span-3">
          <p className="eyebrow mb-4 text-fg-faint">{t("explore")}</p>
          <ul className="flex flex-col gap-2">
            {links.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="font-serif text-h3 italic hover:text-accent">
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
      <Container className="border-t border-line py-5">
        <p className="folio">
          {t("rights", { year: new Date().getFullYear() })} — {t("note")}
        </p>
      </Container>
    </footer>
  );
}
