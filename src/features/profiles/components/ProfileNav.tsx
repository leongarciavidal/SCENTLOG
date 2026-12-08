"use client";

import { useTranslations } from "next-intl";
import { ViewTransition } from "react";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export const PROFILE_TABS = [
  { key: "overview", path: "" },
  { key: "activity", path: "/activity" },
  { key: "collection", path: "/collection" },
  { key: "diary", path: "/diary" },
  { key: "ratings", path: "/ratings" },
  { key: "reviews", path: "/reviews" },
  { key: "wishlist", path: "/wishlist" },
  { key: "lists", path: "/lists" },
  { key: "layering", path: "/layering" },
  { key: "likes", path: "/likes" },
  { key: "tags", path: "/tags" },
  { key: "network", path: "/followers", also: ["/following"] },
] as const;

/** Secondary navigation inside a profile; scrolls horizontally on phones. */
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
      <ul className="-mb-px flex [scrollbar-width:none] gap-6 overflow-x-auto [&::-webkit-scrollbar]:hidden">
        {PROFILE_TABS.map((tab) => {
          const active = isActive(tab);
          return (
            <li key={tab.key} className="shrink-0">
              <Link
                href={`${base}${tab.path}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-10 items-center border-b-2 border-transparent text-sm font-medium transition-colors duration-[var(--duration-state)] sm:h-11",
                  active ? "text-fg" : "text-fg-muted hover:border-line-strong hover:text-fg",
                )}
              >
                {t(tab.key)}
                {active ? (
                  // The brass bar glides to the new tab when the page changes.
                  <ViewTransition name="profile-tab-indicator" share="morph" default="none">
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-accent"
                    />
                  </ViewTransition>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
