import { getTranslations } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { hasPublishedJournal } from "@/features/journal/queries";
import { cn } from "@/lib/utils";

import { HeaderAccount, HeaderNavLink } from "./HeaderAccount";
import { Wordmark } from "./Wordmark";

/**
 * Only links to sections that exist are shown. Discover, Lists, etc. are
 * added as their milestones ship. The language switcher lives in the footer
 * on small screens to keep the header uncluttered.
 */
/**
 * Main sections. On small screens only the `mobile` ones show, and `wide` ones
 * only on extra-large screens; all are in the footer.
 */
const NAV: {
  href: string;
  label: "discover" | "fragrances" | "brands" | "lists" | "layering" | "journal" | "feed";
  mobile: boolean;
  wide?: boolean;
  auth?: boolean;
}[] = [
  { href: "/discover", label: "discover", mobile: true },
  { href: "/fragrances", label: "fragrances", mobile: true },
  { href: "/brands", label: "brands", mobile: false },
  { href: "/lists", label: "lists", mobile: false },
  { href: "/layering", label: "layering", mobile: false, wide: true },
  { href: "/journal", label: "journal", mobile: false },
  { href: "/feed", label: "feed", mobile: false, auth: true },
];

export async function SiteHeader() {
  const t = await getTranslations("Nav");
  const journal = await hasPublishedJournal();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <Container className="flex h-14 items-center justify-between gap-3 sm:h-16 sm:gap-6">
        <Wordmark />
        <div className="flex items-center gap-2 sm:gap-5">
          <nav aria-label={t("label")} className="flex items-center gap-3 sm:gap-4 lg:gap-6">
            {NAV.filter((item) => item.label !== "journal" || journal).map((item) => (
              <HeaderNavLink
                key={item.href}
                href={item.href}
                authOnly={item.auth}
                className={cn(
                  "grow-underline pb-0.5 text-[0.8125rem] font-medium text-fg-muted hover:text-fg sm:text-sm",
                  !item.mobile && (item.wide ? "hidden xl:inline" : "hidden lg:inline"),
                )}
                // Signed-in phones need the room for "+ Log"; Discover stays in the footer.
                signedInClassName={item.label === "discover" ? "hidden sm:inline" : undefined}
              >
                {t(item.label)}
              </HeaderNavLink>
            ))}
          </nav>
          <HeaderAccount />
        </div>
      </Container>
    </header>
  );
}
