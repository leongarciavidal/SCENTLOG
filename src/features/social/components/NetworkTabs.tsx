import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Followers / Following switch inside the profile Network section. */
export async function NetworkTabs({
  username,
  active,
}: {
  username: string;
  active: "followers" | "following";
}) {
  const t = await getTranslations("Social");
  return (
    <nav aria-label={t("networkLabel")} className="flex gap-2 border-b border-rule pb-5">
      {(["followers", "following"] as const).map((key) => (
        <Link
          key={key}
          href={`/${username}/${key}`}
          aria-current={active === key ? "page" : undefined}
          className={cn(
            "inline-flex h-8 items-center rounded-sm px-3 text-secondary font-semibold",
            active === key ? "bg-accent text-canvas" : "bg-elevated text-fg-muted hover:text-fg",
          )}
        >
          {t(key === "followers" ? "followersTab" : "followingTab")}
        </Link>
      ))}
    </nav>
  );
}
