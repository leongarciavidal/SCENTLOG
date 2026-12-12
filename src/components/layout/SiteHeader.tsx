import { getTranslations } from "next-intl/server";

import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentProfile } from "@/features/auth/session";
import { hasPublishedJournal } from "@/features/journal/queries";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { QuickLogLazy } from "@/features/quicklog/components/QuickLogLazy";
import { QuickLogButton } from "@/features/quicklog/components/QuickLogButton";
import { ThemeToggleButton } from "@/features/theme/ThemeToggle";

import { LocaleSwitcher } from "./LocaleSwitcher";
import { NotificationsBell } from "./NotificationsBell";
import { UserMenu } from "./UserMenu";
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
  const [profile, journal] = await Promise.all([getCurrentProfile(), hasPublishedJournal()]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <Container className="flex h-14 items-center justify-between gap-3 sm:h-16 sm:gap-6">
        <Wordmark />
        <div className="flex items-center gap-2 sm:gap-5">
          <nav aria-label={t("label")} className="flex items-center gap-3 sm:gap-4 lg:gap-6">
            {NAV.filter(
              (item) => (!item.auth || profile) && (item.label !== "journal" || journal),
            ).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "grow-underline pb-0.5 text-[0.8125rem] font-medium text-fg-muted hover:text-fg sm:text-sm",
                  !item.mobile && (item.wide ? "hidden xl:inline" : "hidden lg:inline"),
                  // Signed-in phones need the room for "+ Log"; Discover stays in the footer.
                  item.label === "discover" && profile && "hidden sm:inline",
                )}
              >
                {t(item.label)}
              </Link>
            ))}
          </nav>
          {profile ? (
            <QuickLogButton signedIn />
          ) : (
            <span className="hidden xl:inline-flex">
              <QuickLogButton signedIn={false} />
            </span>
          )}
          <LocaleSwitcher className="hidden sm:flex" />
          {/* Signed in, the theme switch is also in the account menu. */}
          <ThemeToggleButton className={profile ? "max-[359px]:hidden" : undefined} />
          {profile ? <NotificationsBell userId={profile.id} /> : null}
          {profile ? (
            <UserMenu
              username={profile.username}
              displayName={profile.display_name}
              avatarUrl={profile.avatar_url}
              isAdmin={profile.is_admin}
            />
          ) : (
            <div className="flex items-center gap-4 border-l border-line pl-3 sm:border-0 sm:pl-0">
              <Link
                href="/login"
                className="text-[0.8125rem] font-medium text-fg-muted hover:text-fg sm:text-sm"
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
      {profile ? <QuickLogLazy username={profile.username} /> : null}
    </header>
  );
}
