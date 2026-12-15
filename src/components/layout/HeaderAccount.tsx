"use client";

import { useTranslations } from "next-intl";

import { buttonClasses } from "@/components/ui/Button";
import { QuickLogButton } from "@/features/quicklog/components/QuickLogButton";
import { QuickLogLazy } from "@/features/quicklog/components/QuickLogLazy";
import { ThemeToggleButton } from "@/features/theme/ThemeToggle";
import { useViewer } from "@/features/viewer/ViewerProvider";
import { Link } from "@/i18n/navigation";

import { LocaleSwitcher } from "./LocaleSwitcher";
import { NotificationsBell } from "./NotificationsBell";
import { UserMenu } from "./UserMenu";

/**
 * Right-hand side of the header: depends on who is visiting, so it is drawn
 * in the browser (see ViewerProvider) and the page itself can be cached.
 */
export function HeaderAccount() {
  const t = useTranslations("Nav");
  const { status, viewer, unread } = useViewer();

  return (
    <>
      {viewer ? (
        <QuickLogButton signedIn />
      ) : (
        <span className="hidden xl:inline-flex">
          <QuickLogButton signedIn={false} />
        </span>
      )}
      <LocaleSwitcher className="hidden sm:flex" />
      {/* Signed in, the theme switch is also in the account menu. */}
      <ThemeToggleButton className={viewer ? "max-[359px]:hidden" : undefined} />
      {viewer ? (
        <>
          <NotificationsBell count={unread} />
          <UserMenu
            username={viewer.username}
            displayName={viewer.display_name}
            avatarUrl={viewer.avatar_url}
            isAdmin={viewer.is_admin}
          />
          <QuickLogLazy username={viewer.username} />
        </>
      ) : status === "unknown" ? (
        // Session still being checked: keep the room of the avatar.
        <span aria-hidden="true" className="size-8 rounded-full bg-elevated/60" />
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
    </>
  );
}

/** A header link that depends on the visitor (e.g. Feed only when signed in). */
export function HeaderNavLink({
  href,
  className,
  signedInClassName,
  authOnly = false,
  children,
}: {
  href: string;
  className: string;
  /** Extra classes once signed in (phones need the room for "+ Log"). */
  signedInClassName?: string;
  authOnly?: boolean;
  children: React.ReactNode;
}) {
  const { viewer } = useViewer();
  if (authOnly && !viewer) return null;
  return (
    <Link
      href={href}
      className={viewer && signedInClassName ? `${className} ${signedInClassName}` : className}
    >
      {children}
    </Link>
  );
}
