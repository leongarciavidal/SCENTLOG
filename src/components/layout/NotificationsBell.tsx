import { getTranslations } from "next-intl/server";

import { countNewNotifications, getSeenAt } from "@/features/notifications/queries";
import { Link } from "@/i18n/navigation";

/** Bell in the header with a dot while there are unseen notifications. */
export async function NotificationsBell({ userId }: { userId: string }) {
  const [t, since] = await Promise.all([getTranslations("Notifications"), getSeenAt()]);
  const count = await countNewNotifications(userId, since);

  return (
    <Link
      href="/notifications"
      className="relative flex size-8 items-center justify-center rounded-full text-fg-muted hover:text-fg"
    >
      <span className="sr-only">{count > 0 ? t("bellNew", { count }) : t("bell")}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
        <path
          d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 3.5a2 2 0 0 0 4 0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      {count > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0.5 flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[0.625rem] leading-4 font-semibold text-canvas"
        >
          {count > 9 ? "9+" : count}
        </span>
      ) : null}
    </Link>
  );
}
