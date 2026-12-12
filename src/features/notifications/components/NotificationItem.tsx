import { getFormatter, getTranslations } from "next-intl/server";

import { DemoBadge } from "@/components/demo/DemoBadge";
import { Avatar } from "@/components/profile/Avatar";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import type { Notification } from "../queries";

const linkClass = "text-lg text-fg hover:text-accent";

/** "<avatar> Marta liked your review of Khamrah · 2 h", highlighted while new. */
export async function NotificationItem({ item, isNew }: { item: Notification; isNew: boolean }) {
  const [t, format] = await Promise.all([getTranslations("Notifications"), getFormatter()]);
  const actor = item.actor;
  const name = actor.display_name || actor.username;

  let sentence: React.ReactNode;
  let href: string;
  switch (item.kind) {
    case "follow":
      href = `/${actor.username}`;
      sentence = t("follow");
      break;
    case "listLike": {
      href = `/lists/${item.list.id}`;
      sentence = t.rich(item.others.length ? "listLikeMany" : "listLike", {
        title: item.list.title,
        others: item.others.length,
        l: (chunks) => (
          <Link href={href} className={linkClass}>
            {chunks}
          </Link>
        ),
      });
      break;
    }
    case "reply": {
      href = `/reviews/${item.reviewId}`;
      sentence = t.rich("reply", {
        author: item.reviewAuthor,
        fragrance: item.fragrance,
        r: (chunks) => (
          <Link href={href} className={linkClass}>
            {chunks}
          </Link>
        ),
      });
      break;
    }
    case "reviewLike":
    case "comment": {
      href = `/reviews/${item.review.id}`;
      const fragrance = `${item.review.fragrance.brand.name} ${item.review.fragrance.name}`;
      sentence = t.rich(
        item.kind === "reviewLike" && item.others.length ? "reviewLikeMany" : item.kind,
        {
          fragrance,
          others: item.others.length,
          r: (chunks) => (
            <Link href={href} className={linkClass}>
              {chunks}
            </Link>
          ),
        },
      );
      break;
    }
  }

  return (
    <li className={cn("relative flex gap-4 py-5", isNew && "-mx-3 rounded-md bg-elevated/60 px-3")}>
      <Link href={`/${actor.username}`} className="shrink-0" aria-hidden="true" tabIndex={-1}>
        <Avatar url={actor.avatar_url} name={name} size="sm" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="leading-relaxed text-fg-muted">
          <Link href={`/${actor.username}`} className="font-semibold text-fg hover:text-fg-muted">
            {name}
          </Link>{" "}
          {actor.is_demo ? <DemoBadge className="mr-1 align-middle" /> : null}
          {sentence}
        </p>
        {item.others.length > 0 ? (
          <p
            className="flex items-center gap-1.5"
            aria-label={t("othersLabel", { count: item.others.length })}
          >
            {item.others.slice(0, 6).map((other) => (
              <Link
                key={other.username}
                href={`/${other.username}`}
                title={other.display_name || other.username}
              >
                <Avatar
                  url={other.avatar_url}
                  name={other.display_name || other.username}
                  size="sm"
                />
              </Link>
            ))}
          </p>
        ) : null}
        {item.kind === "comment" || item.kind === "reply" ? (
          <Link
            href={href}
            className="line-clamp-2 border-l border-line-strong pl-4 text-sm text-fg-muted hover:text-fg"
          >
            {item.body}
          </Link>
        ) : null}
        <p className="flex items-center gap-2 text-xs text-fg-faint">
          {isNew ? (
            <span className="font-semibold tracking-[0.06em] text-accent uppercase">
              {t("new")}
            </span>
          ) : null}
          <time dateTime={item.created_at}>{format.relativeTime(new Date(item.created_at))}</time>
        </p>
      </div>
    </li>
  );
}
