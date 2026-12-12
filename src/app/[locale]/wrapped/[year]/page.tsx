import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { PosterCard } from "@/components/fragrance/PosterCard";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { RatingStars } from "@/components/ui/RatingStars";
import { getCurrentProfile, requireUser } from "@/features/auth/session";
import { getCardsById } from "@/features/discover/queries";
import { familyTint } from "@/features/lists/tones";
import { WrappedShare } from "@/features/wrapped/components/WrappedShare";
import {
  getWrappedYear,
  getWrappedYears,
  WRAPPED_MIN_ACTIONS,
  wrappedActions,
} from "@/features/wrapped/queries";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { localized } from "@/lib/localized";

type Props = PageProps<"/[locale]/wrapped/[year]">;

const parseYear = (value: string) => {
  const year = Number(value);
  const now = new Date().getUTCFullYear();
  return Number.isInteger(year) && year >= 2000 && year <= now ? year : null;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, year } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Wrapped" });
  // Personal and private: never indexed.
  return { title: t("metaTitle", { year }), robots: { index: false, follow: false } };
}

/** One narrative screen: tall, centred, revealed as it scrolls into view. */
function Screen({
  eyebrow,
  title,
  children,
  className,
}: {
  eyebrow: string;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex min-h-[70svh] flex-col justify-center gap-8 border-b border-line py-16 sm:min-h-[80svh]",
        className,
      )}
    >
      <div className="reveal flex flex-col gap-4">
        <p className="eyebrow text-accent">{eyebrow}</p>
        {title ? <h2 className="max-w-3xl text-h1 text-balance">{title}</h2> : null}
      </div>
      {children ? <div className="reveal">{children}</div> : null}
    </section>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-4">
      <span className="text-display leading-none tabular-nums">{value}</span>
      <span className="eyebrow">{label}</span>
    </div>
  );
}

export default async function WrappedPage({ params }: Props) {
  const { locale, year: rawYear } = await params;
  setRequestLocale(locale as Locale);
  const year = parseYear(rawYear);
  if (!year) notFound();
  await requireUser(locale, `/${locale}/wrapped/${year}`);

  const [t, tl, td, format, profile, data, years] = await Promise.all([
    getTranslations("Wrapped"),
    getTranslations("Logs"),
    getTranslations("Diary"),
    getFormatter(),
    getCurrentProfile(),
    getWrappedYear(year),
    getWrappedYears(),
  ]);
  const name = profile?.display_name || profile?.username || "";
  const otherYears = years.filter((y) => y !== year);

  const yearSwitcher =
    otherYears.length > 0 ? (
      <nav aria-label={t("otherYears")} className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-fg-faint">{t("otherYears")}:</span>
        {otherYears.map((y) => (
          <Link key={y} href={`/wrapped/${y}`} className="chip">
            {y}
          </Link>
        ))}
      </nav>
    ) : null;

  // Too little to tell a story: say what it needs, with no invented filler.
  if (!data || wrappedActions(data) < WRAPPED_MIN_ACTIONS) {
    const done = data ? wrappedActions(data) : 0;
    return (
      <Container className="flex min-h-[70svh] max-w-2xl flex-col justify-center gap-6 py-16">
        <p className="eyebrow text-accent">{t("eyebrow", { year })}</p>
        <h1 className="text-display text-balance">{t("thinTitle")}</h1>
        <p className="text-fg-muted">{t("thinBody", { min: WRAPPED_MIN_ACTIONS, done })}</p>
        <div className="h-1.5 max-w-sm overflow-hidden rounded-full bg-elevated" aria-hidden="true">
          <span
            className="grow-bar block h-full bg-accent"
            style={{ width: `${Math.min(100, (done / WRAPPED_MIN_ACTIONS) * 100)}%` }}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/fragrances" className={buttonClasses("primary")}>
            {t("thinCta")}
          </Link>
        </div>
        {yearSwitcher}
      </Container>
    );
  }

  const ids = [
    ...data.best_rated.map((b) => b.id),
    ...data.most_worn.map((m) => m.id),
    data.first_added,
    data.last_added,
  ].filter((id): id is string => Boolean(id));
  const cards = await getCardsById([...new Set(ids)]);

  const n = (value: number) => format.number(value);
  const peak = data.months.reduce((best, v, i) => (v > data.months[best] ? i : best), 0);
  const maxMonth = Math.max(1, ...data.months);
  const monthName = (i: number, style: "long" | "narrow") =>
    format.dateTime(new Date(Date.UTC(year, i, 1)), { month: style, timeZone: "UTC" });
  const activeMonths = data.months.filter((v) => v > 0).length;
  const familyName = (f: (typeof data.families)[number]) =>
    localized(f, "name", locale) ?? f.name_en;
  const topFamily = data.families[0];
  // Only name a winner when there is one: a tie is not a "house of the year".
  const leader =
    data.brands[0] && (data.brands.length === 1 || data.brands[0].count > data.brands[1].count)
      ? data.brands[0]
      : null;
  const familyTotal = data.families.reduce((sum, f) => sum + f.count, 0);
  const best = data.best_rated.map((b) => ({ ...b, card: cards.get(b.id) })).filter((b) => b.card);
  const worn = data.most_worn.map((m) => ({ ...m, card: cards.get(m.id) })).filter((m) => m.card);
  const first = data.first_added ? cards.get(data.first_added) : undefined;
  const last = data.last_added ? cards.get(data.last_added) : undefined;

  const figures = [
    data.added > 0 && { value: n(data.added), label: t("figures.added", { count: data.added }) },
    data.rated > 0 && { value: n(data.rated), label: t("figures.rated", { count: data.rated }) },
    data.reviews > 0 && {
      value: n(data.reviews),
      label: t("figures.reviews", { count: data.reviews }),
    },
    data.wears > 0 && { value: n(data.wears), label: t("figures.wears", { count: data.wears }) },
    data.wishlisted > 0 && {
      value: n(data.wishlisted),
      label: t("figures.wishlisted", { count: data.wishlisted }),
    },
    data.lists > 0 && { value: n(data.lists), label: t("figures.lists", { count: data.lists }) },
  ].filter(Boolean) as { value: string; label: string }[];

  return (
    <Container className="max-w-5xl">
      {/* 1 · Cover */}
      <section className="flex min-h-[80svh] flex-col justify-center gap-6 border-b border-line py-16">
        <p className="rise eyebrow text-accent">{t("eyebrow", { year })}</p>
        <h1
          className="rise text-[clamp(3rem,11vw,8rem)] leading-[0.92] font-semibold tracking-[-0.045em] text-balance"
          style={{ "--i": 1 } as React.CSSProperties}
        >
          {t("coverTitle", { year })}
        </h1>
        <p
          className="rise max-w-xl text-lg text-fg-muted"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          {t("coverBody", { name, count: data.discovered })}
        </p>
        <p className="rise text-sm text-fg-faint" style={{ "--i": 3 } as React.CSSProperties}>
          {t("scroll")}
        </p>
      </section>

      {/* 2 · Activity */}
      <Screen eyebrow={t("activityEyebrow")} title={t("activityTitle", { months: activeMonths })}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
          {figures.map((f) => (
            <Figure key={f.label} {...f} />
          ))}
        </div>
        <figure className="mt-12 flex flex-col gap-3">
          <figcaption className="text-sm text-fg-muted">
            {t("peak", { month: monthName(peak, "long") })}
          </figcaption>
          <div className="flex h-28 items-end gap-1.5" aria-hidden="true">
            {data.months.map((v, i) => (
              <span key={i} className="flex flex-1 flex-col items-center gap-1.5">
                <span
                  className={cn("w-full rounded-t-sm", i === peak ? "bg-accent" : "bg-fg-faint/40")}
                  style={{ height: `${Math.max(3, (v / maxMonth) * 96)}px` }}
                />
                <span className="text-[0.625rem] text-fg-faint uppercase">
                  {monthName(i, "narrow")}
                </span>
              </span>
            ))}
          </div>
        </figure>
      </Screen>

      {/* 3 · Discoveries */}
      {first || last ? (
        <Screen
          eyebrow={t("discoveriesEyebrow")}
          title={t("discoveriesTitle", { count: data.discovered })}
        >
          <div className="grid grid-cols-2 gap-6 sm:max-w-xl">
            {first ? (
              <div className="flex flex-col gap-3">
                <p className="eyebrow">{t("firstAdded")}</p>
                <PosterCard fragrance={first} />
              </div>
            ) : null}
            {last && last.id !== first?.id ? (
              <div className="flex flex-col gap-3">
                <p className="eyebrow">{t("lastAdded")}</p>
                <PosterCard fragrance={last} />
              </div>
            ) : null}
          </div>
        </Screen>
      ) : null}

      {/* 4 · Olfactive profile */}
      {topFamily ? (
        <Screen
          eyebrow={t("profileEyebrow")}
          title={t("profileTitle", { family: familyName(topFamily) })}
        >
          <ul className="flex max-w-2xl flex-col gap-2">
            {data.families.map((f, i) => (
              <li
                key={f.slug}
                className="relative flex items-center justify-between overflow-hidden rounded-sm px-4 py-3"
              >
                <span
                  aria-hidden="true"
                  className="grow-bar absolute inset-y-0 left-0"
                  style={
                    {
                      width: `${Math.max(10, (f.count / familyTotal) * 100)}%`,
                      background: familyTint(f.slug, 40),
                      "--i": i,
                    } as React.CSSProperties
                  }
                />
                <span className="relative font-semibold">{familyName(f)}</span>
                <span className="folio relative text-fg-muted">
                  {format.number(f.count / familyTotal, { style: "percent" })}
                </span>
              </li>
            ))}
          </ul>
          {data.notes.length > 0 ? (
            <div className="mt-10 flex flex-col gap-3">
              <p className="eyebrow">{t("notes")}</p>
              <ul className="flex flex-wrap gap-2">
                {data.notes.map((note) => (
                  <li key={note.slug}>
                    <Link href={`/fragrances?note=${note.slug}`} className="chip inline-block">
                      {localized(note, "name", locale) ?? note.name_en}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Screen>
      ) : null}

      {/* 5 · Houses */}
      {data.brands.length > 0 ? (
        <Screen
          eyebrow={t("housesEyebrow")}
          title={leader ? t("housesTitle", { house: leader.name }) : t("housesTie")}
        >
          <ol className="flex max-w-2xl flex-col">
            {data.brands.map((b, i) => (
              <li key={b.slug}>
                <Link
                  href={`/brands/${b.slug}`}
                  className="flex items-baseline gap-5 border-b border-line py-4 hover:text-accent"
                >
                  <span className="folio w-6">{String(i + 1).padStart(2, "0")}</span>
                  <span className={cn("flex-1", i === 0 ? "text-h2" : "text-lg")}>{b.name}</span>
                  <span className="text-sm text-fg-faint">
                    {t("houseCount", { count: b.count })}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Screen>
      ) : null}

      {/* 6 · Highlights */}
      {best.length > 0 || worn.length > 0 ? (
        <Screen eyebrow={t("highlightsEyebrow")} title={t("highlightsTitle")}>
          <div className="flex flex-col gap-12">
            {best.length > 0 ? (
              <div className="flex flex-col gap-4">
                <p className="eyebrow">
                  {data.rating_avg !== null && data.rated >= 3
                    ? t("bestRatedAvg", {
                        avg: format.number(data.rating_avg, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        }),
                      })
                    : t("bestRated")}
                </p>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                  {best.map((b) => (
                    <PosterCard
                      key={b.id}
                      fragrance={b.card!}
                      meta={
                        <RatingStars
                          rating={b.rating}
                          label={td("ratingStar", { value: b.rating })}
                          className="origin-left scale-75 sm:scale-100"
                        />
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}
            {worn.length > 0 ? (
              <div className="flex flex-col gap-4">
                <p className="eyebrow">
                  {t("mostWorn", { days: data.wear_days })}
                  {data.top_occasion
                    ? ` · ${t("occasion", { occasion: tl(`occasions.${data.top_occasion as "daily"}`) })}`
                    : ""}
                </p>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                  {worn.map((m) => (
                    <PosterCard
                      key={m.id}
                      fragrance={m.card!}
                      meta={
                        <span className="text-xs text-fg-faint">
                          {t("timesWorn", { count: m.count })}
                        </span>
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </Screen>
      ) : null}

      {/* 7 · Closing card */}
      <section className="flex flex-col gap-8 py-16">
        <div className="reveal flex flex-col gap-4">
          <p className="eyebrow text-accent">{t("closingEyebrow")}</p>
          <h2 className="text-h1 text-balance">{t("closingTitle", { year })}</h2>
          <p className="max-w-xl text-fg-muted">{t("closingBody")}</p>
        </div>
        <WrappedShare
          year={year}
          locale={locale}
          labels={{
            preview: t("share.preview"),
            download: t("share.download"),
            share: t("share.share"),
            shareText: t("share.text", { year }),
            preparing: t("share.preparing"),
            failed: t("share.failed"),
          }}
        />
        {yearSwitcher}
      </section>
    </Container>
  );
}
