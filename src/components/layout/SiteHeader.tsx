import { getTranslations } from "next-intl/server";

import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentProfile } from "@/features/auth/session";
import { hasPublishedJournal } from "@/features/journal/queries";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { LocaleSwitcher } from "./LocaleSwitcher";
import { NotificationsBell } from "./NotificationsBell";
import { UserMenu } from "./UserMenu";
import { Wordmark } from "./Wordmark";

/**
 * Only links to sections that exist are shown. Discover, Lists, etc. are
 * added as their milestones ship. The language switcher lives in the footer
 * on small screens to keep the header uncluttered.
 */
/** Main sections. On small screens only the `mobile` ones show; all are in the footer. */
const NAV: {
  href: string;
  label: "discover" | "fragrances" | "brands" | "lists" | "journal" | "feed";
  mobile: boolean;
  auth?: boolean;
}[] = [
  { href: "/discover", label: "discover", mobile: true },
  { href: "/fragrances", label: "fragrances", mobile: true },
  { href: "/brands", label: "brands", mobile: false },
  { href: "/lists", label: "lists", mobile: false },
  { href: "/journal", label: "journal", mobile: false },
  { href: "/feed", label: "feed", mobile: false, auth: true },
];

export async function SiteHeader() {
  const t = await getTranslations("Nav");
  const [profile, journal] = await Promise.all([getCurrentProfile(), hasPublishedJournal()]);

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-canvas/95 backdrop-blur-sm">
      <Container className="flex h-14 items-center justify-between gap-3 sm:h-[4.25rem] sm:gap-6">
        <Wordmark />
        <div className="flex items-center gap-3 sm:gap-6">
          <nav aria-label={t("label")} className="flex items-center gap-3 sm:gap-4 lg:gap-6">
            {NAV.filter(
              (item) => (!item.auth || profile) && (item.label !== "journal" || journal),
            ).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "font-condensed text-[0.75rem] font-semibold tracking-[0.1em] text-fg-muted uppercase decoration-accent decoration-1 underline-offset-[6px] hover:text-fg hover:underline sm:text-[0.8125rem] sm:tracking-[0.14em]",
                  !item.mobile && "hidden lg:inline",
                )}
              >
                {t(item.label)}
              </Link>
            ))}
          </nav>
          <LocaleSwitcher className="hidden sm:flex" />
          {profile ? <NotificationsBell userId={profile.id} /> : null}
          {profile ? (
            <UserMenu
              username={profile.username}
              displayName={profile.display_name}
              avatarUrl={profile.avatar_url}
              isAdmin={profile.is_admin}
            />
          ) : (
            <div className="flex items-center gap-4 border-l border-line-strong pl-3 sm:border-0 sm:pl-0">
              <Link
                href="/login"
                className="font-condensed text-[0.75rem] font-semibold tracking-[0.1em] text-fg-muted uppercase decoration-accent decoration-1 underline-offset-[6px] hover:text-fg hover:underline sm:text-[0.8125rem] sm:tracking-[0.14em]"
              >
                {t("signIn")}
              </Link>
              <span className="hidden sm:inline-flex">
                <Link href="/signup" className={buttonClasses("primary", undefined, "sm")}>
                  {t("join")}
                </Link>
              </span>
            </div>
          )}
        </div>
      </Container>
    </header>
  );
}
