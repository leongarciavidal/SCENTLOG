"use client";

import { useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export const PROFILE_TABS = [
  { key: "overview", path: "" },
  { key: "activity", path: "/activity" },
  { key: "collection", path: "/collection" },
  { key: "diary", path: "/diary" },
  { key: "reviews", path: "/reviews" },
  { key: "wishlist", path: "/wishlist" },
  { key: "lists", path: "/lists" },
  { key: "likes", path: "/likes" },
  { key: "tags", path: "/tags" },
  { key: "network", path: "/followers", also: ["/following"] },
] as const;

/**
 * Profile sections. Top right of the header on large screens (wrapping onto a
 * second line if needed); a horizontally scrolling row on phones.
 */
export function ProfileNav({ username }: { username: string }) {
  const t = useTranslations("ProfileNav");
  const pathname = usePathname();
  const base = `/${username}`;

  const isActive = (tab: (typeof PROFILE_TABS)[number]) => {
    if (tab.path === "") return pathname === base;
    const paths = [tab.path, ...("also" in tab ? tab.also : [])];
    return paths.some((p) => pathname === base + p || pathname.startsWith(`${base}${p}/`));
  };

  return (
    <nav aria-label={t("label")}>
      <ul className="-mx-4 flex [scrollbar-width:none] gap-x-5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:justify-end lg:gap-y-1 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden">
        {PROFILE_TABS.map((tab) => {
          const active = isActive(tab);
          return (
            <li key={tab.key} className="shrink-0">
              <Link
                href={`${base}${tab.path}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex h-10 items-center border-b-2 text-secondary font-semibold tracking-[0.06em] uppercase lg:mb-0 lg:h-8",
                  active
                    ? "border-accent text-fg"
                    : "border-transparent text-fg-muted hover:border-line-strong hover:text-fg",
                )}
              >
                {t(tab.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
