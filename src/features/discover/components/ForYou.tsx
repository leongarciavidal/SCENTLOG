import { getLocale, getTranslations } from "next-intl/server";

import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { localized } from "@/lib/localized";

import type { Recommendation } from "../queries";
import { Shelf } from "./Shelf";

const MIN_SEEDS = 3;

/**
 * "For you": recommendations explained by the user's own taste, or what is
 * missing to get them (signed out, or fewer than three liked fragrances).
 */
export async function ForYou({
  data,
}: {
  data: { items: Recommendation[]; seeds: number } | null;
}) {
  const [t, tf, locale] = await Promise.all([
    getTranslations("Discover.forYou"),
    getTranslations("Fragrance"),
    getLocale(),
  ]);

  if (!data) {
    return (
      <Invite title={t("signedOutTitle")} body={t("signedOutBody")}>
        <Link href="/signup" className={buttonClasses("primary", undefined, "sm")}>
          {t("signUp")}
        </Link>
        <Link href="/login" className="link-underline text-sm text-fg-muted">
          {t("logIn")}
        </Link>
      </Invite>
    );
  }

  if (data.items.length === 0) {
    const missing = Math.max(MIN_SEEDS - data.seeds, 0);
    return (
      <Invite
        title={missing > 0 ? t("needMoreTitle") : t("noneTitle")}
        body={missing > 0 ? t("needMoreBody", { missing }) : t("noneBody")}
      >
        {missing > 0 ? (
          <span
            className="flex gap-1.5"
            role="img"
            aria-label={t("progress", { count: data.seeds, total: MIN_SEEDS })}
          >
            {Array.from({ length: MIN_SEEDS }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 w-8 rounded-full ${i < data.seeds ? "bg-accent" : "bg-line-strong"}`}
              />
            ))}
          </span>
        ) : null}
        <Link href="/fragrances" className="link-underline text-sm text-fg-muted">
          {t("browse")}
        </Link>
      </Invite>
    );
  }

  const because = (rec: Recommendation) => {
    const seed = rec.seed?.name ?? "";
    switch (rec.reason) {
      case "note":
        return t("because.note", {
          note: rec.trait ? (localized(rec.trait, "name", locale) ?? rec.trait.name_en) : "",
          seed,
        });
      case "family":
        return t("because.family", {
          family: rec.trait ? (localized(rec.trait, "name", locale) ?? rec.trait.name_en) : "",
          seed,
        });
      case "accord":
        return t("because.accord", {
          accord: rec.trait ? tf(`accords.${rec.trait.slug}` as never) : "",
          seed,
        });
      default:
        return t("because.brand", { brand: rec.fragrance.brand.name, seed });
    }
  };

  return (
    <Shelf
      label={t("title")}
      items={data.items.map((rec) => ({
        fragrance: rec.fragrance,
        meta: <span className="line-clamp-2 text-fg-muted">{because(rec)}</span>,
      }))}
    />
  );
}

function Invite({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-l-2 border-accent py-1 pl-5 sm:max-w-2xl">
      <p className="text-h3 text-fg">{title}</p>
      <p className="text-sm leading-relaxed text-fg-muted">{body}</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">{children}</div>
    </div>
  );
}
