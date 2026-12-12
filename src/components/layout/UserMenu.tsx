import { getLocale, getTranslations } from "next-intl/server";

import { Avatar } from "@/components/profile/Avatar";
import { signOut } from "@/features/auth/actions";
import { ThemeSwitch } from "@/features/theme/ThemeToggle";
import { Link } from "@/i18n/navigation";

import { DropdownDetails } from "./DropdownDetails";

/**
 * Account menu built on <details>/<summary>: keyboard accessible and works
 * without JavaScript; with JavaScript it closes after choosing an item. Sign out is a real form POST (Server Action).
 */
export async function UserMenu({
  username,
  displayName,
  avatarUrl,
  isAdmin = false,
}: {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isAdmin?: boolean;
}) {
  const t = await getTranslations("Nav");
  const locale = await getLocale();
  const itemClass =
    "block rounded-md px-3 py-2 text-sm text-fg-muted hover:bg-elevated hover:text-fg";

  return (
    <DropdownDetails className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 [&::-webkit-details-marker]:hidden">
        <span className="sr-only">{t("account")}:</span>
        <Avatar url={avatarUrl} name={displayName || username} size="sm" />
        <span className="hidden max-w-24 truncate text-secondary font-semibold text-fg-muted group-open:text-fg hover:text-fg md:inline xl:max-w-40">
          {username}
        </span>
        <svg
          viewBox="0 0 12 12"
          aria-hidden="true"
          className="hidden size-3 text-fg-faint transition-transform duration-200 group-open:rotate-180 md:block"
        >
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </summary>
      <div className="menu-pop absolute right-0 z-50 mt-3 w-60 rounded-lg border border-line bg-surface p-1.5 shadow-lg shadow-black/20">
        <Link href={`/${username}`} className={itemClass}>
          {t("profile")}
        </Link>
        <Link href="/feed" className={itemClass}>
          {t("feed")}
        </Link>
        <Link href="/notifications" className={itemClass}>
          {t("notifications")}
        </Link>
        <Link href={`/${username}/collection`} className={itemClass}>
          {t("collection")}
        </Link>
        <Link href={`/${username}/lists`} className={itemClass}>
          {t("myLists")}
        </Link>
        <Link href="/wrapped" className={itemClass}>
          {t("wrapped")}
        </Link>
        <Link href="/settings/profile" className={itemClass}>
          {t("settings")}
        </Link>
        {isAdmin ? (
          <Link href="/admin/journal" className={itemClass}>
            {t("journalAdmin")}
          </Link>
        ) : null}
        {isAdmin ? (
          <Link href="/admin/brands" className={itemClass}>
            {t("brandsAdmin")}
          </Link>
        ) : null}
        {isAdmin ? (
          <Link href="/admin/demo" className={itemClass}>
            {t("demoAdmin")}
          </Link>
        ) : null}
        <div className="my-1.5 h-px bg-line" />
        <div className="px-3 py-2">
          <ThemeSwitch className="w-full [&>button]:flex-1 [&>button]:justify-center" />
        </div>
        <div className="my-1.5 h-px bg-line" />
        <form action={signOut.bind(null, locale)}>
          <button type="submit" className={`${itemClass} w-full text-left`}>
            {t("signOut")}
          </button>
        </form>
      </div>
    </DropdownDetails>
  );
}
