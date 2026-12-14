import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { CSSProperties, ReactNode } from "react";

import { DemoBadge } from "@/components/demo/DemoBadge";
import { FragranceArtwork } from "@/components/fragrance/FragranceArtwork";
import { Container } from "@/components/ui/Container";
import { ACCORDS } from "@/features/fragrances/catalogue-options";
import { analyse, LAYERS, type CompareAnalysis } from "@/features/compare/analysis";
import { ComparePicker } from "@/features/compare/components/ComparePicker";
import { CompareShare } from "@/features/compare/components/CompareShare";
import {
  COMPARE_MAX,
  compareHref,
  isCanonical,
  parseCompareSlugs,
} from "@/features/compare/params";
import { getCompareFragrances, type CompareFragrance } from "@/features/compare/queries";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";
import { localized } from "@/lib/localized";
import { alternatesFor, openGraphFor } from "@/lib/seo";
import { cn } from "@/lib/utils";

type Props = PageProps<"/[locale]/compare">;

async function load(props: Props) {
  const [{ locale }, query] = await Promise.all([props.params, props.searchParams]);
  const raw = query.f;
  const slugs = parseCompareSlugs(raw);
  return { locale: locale as Locale, raw, slugs };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, slugs } = await load(props);
  const t = await getTranslations({ locale, namespace: "Compare" });
  const items = await getCompareFragrances(slugs);
  const title =
    items.length >= 2
      ? t("metaTitleWith", { names: items.map((f) => f.name).join(" · ") })
      : t("metaTitle");
  const description = t("metaDescription");
  return {
    title,
    description,
    // Every combination is a URL of its own: shareable, but not worth indexing.
    robots: { index: false, follow: true },
    alternates: alternatesFor(locale, compareHref(slugs)),
    openGraph: openGraphFor(locale, { title, description, image: items[0]?.image_url }),
  };
}

export default async function ComparePage(props: Props) {
  const { locale, raw, slugs } = await load(props);
  setRequestLocale(locale);
  // Repeated, malformed or extra slugs: send to the clean, canonical URL.
  if (!isCanonical(raw, slugs)) redirect({ href: compareHref(slugs), locale });

  const [t, tf, tp, items] = await Promise.all([
    getTranslations("Compare"),
    getTranslations("Fragrance"),
    getTranslations("FragrancePage"),
    getCompareFragrances(slugs),
  ]);
  const accordName = (accord: string) => (isAccord(accord) ? tf(`accords.${accord}`) : accord);
  const missing = slugs.length - items.length;
  const present = items.map((f) => f.slug);
  const a = analyse(items);
  const shareUrl = `${siteUrl}/${locale}${compareHref(present)}`;
  const shareTitle = t("metaTitleWith", { names: items.map((f) => f.name).join(" · ") });

  return (
    <Container className="py-10 sm:py-14">
      <header className="mb-8 flex max-w-3xl flex-col gap-3 sm:mb-10">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1 className="text-display">{t("title")}</h1>
        <p className="text-body text-fg-muted">{t("intro", { max: COMPARE_MAX })}</p>
      </header>

      {missing > 0 ? (
        <p
          role="status"
          className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line bg-surface px-4 py-3 text-sm text-fg-muted"
        >
          {t("missing", { count: missing })}
          <Link
            href={compareHref(present)}
            className="font-medium text-fg underline underline-offset-4"
          >
            {t("cleanLink")}
          </Link>
        </p>
      ) : null}

      {items.length === 0 ? (
        <div className="flex max-w-xl flex-col gap-4">
          <ComparePicker slugs={[]} ids={[]} />
          <p className="text-sm text-fg-faint">{t("emptyHint")}</p>
        </div>
      ) : (
        <>
          <Columns count={items.length}>
            {items.map((f, i) => (
              <Bottle
                key={f.id}
                f={f}
                index={i}
                removeHref={compareHref(present.filter((s) => s !== f.slug))}
                labels={{
                  open: t("openPage"),
                  remove: t("remove", { name: f.name }),
                  concentration: tf(`concentration.${f.concentration}`),
                }}
              />
            ))}
          </Columns>

          {items.length < COMPARE_MAX ? (
            <div className="mt-8 max-w-xl">
              <ComparePicker slugs={present} ids={items.map((f) => f.id)} />
              {items.length === 1 ? (
                <p className="mt-3 text-sm text-fg-faint">{t("needAnother")}</p>
              ) : null}
            </div>
          ) : (
            <p className="mt-6 text-sm text-fg-faint">{t("full", { max: COMPARE_MAX })}</p>
          )}

          {items.length >= 2 ? (
            <>
              <SharedSummary items={items} a={a} locale={locale} />

              <section aria-labelledby="compare-details" className="mt-14">
                <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
                  <h2 id="compare-details" className="text-h2">
                    {t("details")}
                  </h2>
                  <p className="flex items-center gap-2 text-xs text-fg-faint">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                    {t("legend")}
                  </p>
                </div>

                <Columns count={items.length}>
                  <Row label={tp("communityRating")}>
                    {items.map((f, i) => (
                      <RatingCell key={f.id} a={a} i={i} t={t} />
                    ))}
                  </Row>

                  <Row label={tp("reviews")}>
                    {items.map((f) => (
                      <Cell key={f.id}>
                        {f.review_count > 0 ? (
                          <>
                            <span className="text-h3 tabular-nums">{f.review_count}</span>
                            <Meter value={a.maxReviews ? f.review_count / a.maxReviews : 0} />
                            <Link
                              href={`/fragrances/${f.slug}#reviews`}
                              className="text-xs text-fg-muted underline-offset-4 hover:text-fg hover:underline"
                            >
                              {t("readReviews")}
                            </Link>
                          </>
                        ) : (
                          <Missing>{t("noReviews")}</Missing>
                        )}
                      </Cell>
                    ))}
                  </Row>

                  <Row
                    label={tp("released")}
                    same={allSame(items.map((f) => f.release_year))}
                    sameLabel={t("same")}
                  >
                    {items.map((f) => (
                      <Cell key={f.id}>
                        {f.release_year ? (
                          <>
                            <span className="text-h3 tabular-nums">{f.release_year}</span>
                            {a.years && a.years.max > a.years.min ? (
                              <Timeline year={f.release_year} range={a.years} />
                            ) : null}
                          </>
                        ) : (
                          <Missing>{t("noYear")}</Missing>
                        )}
                      </Cell>
                    ))}
                  </Row>

                  <Row
                    label={t("concentration")}
                    same={allSame(items.map((f) => f.concentration))}
                    sameLabel={t("same")}
                  >
                    {items.map((f) => (
                      <Cell key={f.id}>
                        <span className="text-body font-medium">
                          {tf(`concentration.${f.concentration}`)}
                        </span>
                      </Cell>
                    ))}
                  </Row>

                  <Row label={tp("family")} same={!!a.family} sameLabel={t("same")}>
                    {items.map((f) => (
                      <Cell key={f.id}>
                        {f.family ? (
                          <Link
                            href={`/fragrances?family=${f.family.slug}`}
                            className={cn(
                              "text-body font-medium hover:underline",
                              a.family && "text-accent",
                            )}
                          >
                            {localized(f.family, "name", locale)}
                          </Link>
                        ) : (
                          <Missing>{t("noFamily")}</Missing>
                        )}
                      </Cell>
                    ))}
                  </Row>

                  <Row label={tp("perfumers")}>
                    {items.map((f) => {
                      const people = f.perfumers.map((p) => p.perfumer).filter((p) => !!p);
                      const shared = new Set(a.perfumers.map((p) => p.slug));
                      return (
                        <Cell key={f.id}>
                          {people.length ? (
                            <ul className="flex flex-col gap-1">
                              {people.map((p) => (
                                <li key={p.slug}>
                                  <Link
                                    href={`/perfumers/${p.slug}`}
                                    className={cn(
                                      "text-sm hover:underline",
                                      shared.has(p.slug)
                                        ? "font-semibold text-fg"
                                        : "text-fg-muted",
                                    )}
                                  >
                                    {shared.has(p.slug) ? <Dot /> : null}
                                    {p.name}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <Missing>{t("noPerfumer")}</Missing>
                          )}
                        </Cell>
                      );
                    })}
                  </Row>

                  <Row label={tp("accords")}>
                    {items.map((f) => (
                      <Cell key={f.id}>
                        {f.accords?.length ? (
                          <ul className="flex flex-wrap gap-1.5">
                            {f.accords.map((accord) => {
                              const shared = (a.accordCounts.get(accord) ?? 0) >= 2;
                              return (
                                <li
                                  key={accord}
                                  className={cn(
                                    "rounded-full px-2.5 py-0.5 text-xs",
                                    shared
                                      ? "bg-accent text-canvas"
                                      : "text-fg-muted ring-1 ring-line ring-inset",
                                  )}
                                >
                                  {accordName(accord)}
                                  {shared ? (
                                    <span className="sr-only"> · {t("sharedShort")}</span>
                                  ) : null}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <Missing>{t("noAccords")}</Missing>
                        )}
                      </Cell>
                    ))}
                  </Row>

                  {LAYERS.map((layer) => (
                    <Row key={layer} label={t("notesLayer", { layer: tp(`layers.${layer}`) })}>
                      {items.map((f) => {
                        const layerNotes = f.notes
                          .filter((n) => n.layer === layer && n.note)
                          .sort((x, y) => x.position - y.position);
                        return (
                          <Cell key={f.id}>
                            {f.notes.length === 0 ? (
                              layer === "top" ? (
                                <Missing>{t("noNotes")}</Missing>
                              ) : null
                            ) : layerNotes.length ? (
                              <ul className="flex flex-col gap-1">
                                {layerNotes.map(({ note }) => {
                                  const shared = (a.noteCounts.get(note!.slug) ?? 0) >= 2;
                                  return (
                                    <li key={note!.slug}>
                                      <Link
                                        href={`/fragrances?note=${note!.slug}`}
                                        className={cn(
                                          "text-sm hover:underline",
                                          shared ? "font-semibold text-fg" : "text-fg-muted",
                                        )}
                                      >
                                        {shared ? <Dot /> : null}
                                        {localized(note!, "name", locale)}
                                        {shared ? (
                                          <span className="sr-only"> · {t("sharedShort")}</span>
                                        ) : null}
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            ) : (
                              <span aria-label={t("noLayer")} className="text-sm text-fg-faint">
                                —
                              </span>
                            )}
                          </Cell>
                        );
                      })}
                    </Row>
                  ))}
                </Columns>
              </section>

              <footer className="mt-14 flex flex-col gap-3 border-t border-rule pt-6 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-fg-muted">{t("shareHint")}</p>
                <CompareShare url={shareUrl} title={shareTitle} />
              </footer>
              <p className="mt-6 max-w-2xl text-xs text-fg-faint">{t("dataNote")}</p>
            </>
          ) : null}
        </>
      )}
    </Container>
  );
}

// ---------------------------------------------------------------------------
// Layout pieces
// ---------------------------------------------------------------------------

/**
 * One column per fragrance, aligned across every section. Two columns fit a
 * phone; with three or four the whole block scrolls sideways (snapping per
 * column) while the section labels stay pinned to the left edge.
 */
function Columns({ count, children }: { count: number; children: ReactNode }) {
  return (
    <div className="-mx-4 [scrollbar-width:thin] overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <div
        className="grid snap-x snap-mandatory gap-x-4 sm:gap-x-6"
        style={
          {
            gridTemplateColumns: `repeat(${count}, minmax(${count > 2 ? "9.75rem" : "8.5rem"}, 1fr))`,
          } as CSSProperties
        }
      >
        {children}
      </div>
    </div>
  );
}

function Row({
  label,
  same,
  sameLabel,
  children,
}: {
  label: string;
  same?: boolean;
  sameLabel?: string;
  children: ReactNode;
}) {
  return (
    <>
      <div className="col-span-full mt-7 border-t border-line pt-4 first:mt-0">
        <div className="sticky left-0 flex w-fit items-center gap-2">
          <h3 className="eyebrow">{label}</h3>
          {same ? (
            <span className="rounded-full bg-elevated px-2 py-0.5 text-[0.6875rem] text-fg-muted">
              {sameLabel}
            </span>
          ) : null}
        </div>
      </div>
      {children}
    </>
  );
}

function Cell({ children }: { children: ReactNode }) {
  return <div className="flex snap-start flex-col items-start gap-1.5 pt-3">{children}</div>;
}

function Missing({ children }: { children: ReactNode }) {
  return <span className="text-sm text-fg-faint italic">{children}</span>;
}

function Dot() {
  return (
    <span
      aria-hidden="true"
      className="mr-1.5 inline-block size-1.5 -translate-y-0.5 rounded-full bg-accent align-middle"
    />
  );
}

function Meter({ value, strong = false }: { value: number; strong?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="block h-1 w-full max-w-40 overflow-hidden rounded-full bg-line"
    >
      <span
        className={cn("block h-full rounded-full", strong ? "bg-accent" : "bg-fg-faint")}
        style={{ width: `${Math.max(4, Math.round(value * 100))}%` }}
      />
    </span>
  );
}

function Timeline({ year, range }: { year: number; range: { min: number; max: number } }) {
  const at = (year - range.min) / (range.max - range.min);
  return (
    <span aria-hidden="true" className="relative block h-3 w-full max-w-40">
      <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
      <span className="absolute top-0 left-0 h-3 w-px bg-line-strong" />
      <span className="absolute top-0 right-0 h-3 w-px bg-line-strong" />
      <span
        className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
        style={{ left: `${at * 100}%` }}
      />
    </span>
  );
}

const ACCORD_SET = new Set<string>(ACCORDS);
function isAccord(value: string): value is (typeof ACCORDS)[number] {
  return ACCORD_SET.has(value);
}

function allSame<T>(values: T[]) {
  return values.every((v) => v !== null && v === values[0]);
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

function Bottle({
  f,
  index,
  removeHref,
  labels,
}: {
  f: CompareFragrance;
  index: number;
  removeHref: string;
  labels: { open: string; remove: string; concentration: string };
}) {
  return (
    <article className="flex snap-start flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs text-fg-faint tabular-nums">
          {String(index + 1).padStart(2, "0")}
        </span>
        <Link
          href={removeHref}
          scroll={false}
          aria-label={labels.remove}
          title={labels.remove}
          className="flex size-8 items-center justify-center rounded-full text-fg-faint hover:bg-elevated hover:text-fg"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5">
            <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Link>
      </div>
      {/* The name link below is the accessible one; this picture link is for pointers. */}
      <Link href={`/fragrances/${f.slug}`} className="group block" tabIndex={-1} aria-hidden="true">
        <FragranceArtwork
          name={f.name}
          brand={f.brand.name}
          concentrationShort={f.concentration.toUpperCase()}
          year={f.release_year}
          imageUrl={f.image_url}
          familySlug={f.family?.slug}
          priority={index < 2}
          morph={`fragrance-${f.slug}`}
        />
      </Link>
      <div className="flex flex-col gap-1">
        <Link href={`/brands/${f.brand.slug}`} className="eyebrow truncate hover:text-fg">
          {f.brand.name}
        </Link>
        <h2 className="text-h3 leading-tight text-balance">
          <Link href={`/fragrances/${f.slug}`} className="hover:underline">
            {f.name}
          </Link>
        </h2>
        <p className="text-xs text-fg-muted">
          {labels.concentration}
          {f.release_year ? ` · ${f.release_year}` : ""}
        </p>
      </div>
      <Link
        href={`/fragrances/${f.slug}`}
        className="text-xs font-semibold text-accent underline-offset-4 hover:underline"
      >
        {labels.open} →
      </Link>
    </article>
  );
}

async function RatingCell({
  a,
  i,
  t,
}: {
  a: CompareAnalysis;
  i: number;
  t: Awaited<ReturnType<typeof getTranslations<"Compare">>>;
}) {
  const r = a.ratings[i];
  if (!r) {
    return (
      <Cell>
        <Missing>{t("noRating")}</Missing>
      </Cell>
    );
  }
  const best = a.bestRatingIndex === i;
  return (
    <Cell>
      <span className="flex items-baseline gap-1">
        <span
          className={cn(
            "font-display text-[2rem] leading-none tabular-nums",
            best && "text-accent",
          )}
        >
          {r.average.toFixed(1)}
        </span>
        <span className="text-xs text-fg-faint">/ 5</span>
      </span>
      <Meter value={r.average / 5} strong={best} />
      <span className="flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
        {t("ratingCount", { count: r.count })}
        {r.demoCount > 0 ? <DemoBadge /> : null}
      </span>
      {best ? (
        <span className="text-[0.6875rem] font-semibold text-accent">{t("best")}</span>
      ) : null}
    </Cell>
  );
}

async function SharedSummary({
  items,
  a,
  locale,
}: {
  items: CompareFragrance[];
  a: CompareAnalysis;
  locale: Locale;
}) {
  const [t, tf] = await Promise.all([getTranslations("Compare"), getTranslations("Fragrance")]);
  const nameOf = (slug: string) => items.find((f) => f.slug === slug)?.name ?? slug;
  const many = items.length > 2;
  const accordLabel = (accord: string) => (isAccord(accord) ? tf(`accords.${accord}`) : accord);

  const facts: { label: string; body: ReactNode }[] = [];
  if (a.sameBrand) facts.push({ label: t("sameHouse"), body: items[0].brand.name });
  if (a.family) facts.push({ label: t("sameFamily"), body: localized(a.family, "name", locale) });
  if (a.perfumers.length)
    facts.push({ label: t("samePerfumer"), body: a.perfumers.map((p) => p.name).join(", ") });

  const chips = (values: string[], strong: boolean) => (
    <ul className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <li
          key={v}
          className={cn(
            "rounded-full px-3 py-1 text-sm",
            strong ? "bg-accent text-canvas" : "bg-elevated text-fg",
          )}
        >
          {v}
        </li>
      ))}
    </ul>
  );

  const nothing =
    facts.length === 0 &&
    a.notes.all.length + a.notes.some.length + a.accords.all.length + a.accords.some.length === 0;

  return (
    <section
      aria-labelledby="compare-shared"
      className="mt-14 rounded-lg bg-surface p-5 ring-1 ring-line sm:p-8"
    >
      <h2 id="compare-shared" className="text-h2">
        {t("sharedTitle")}
      </h2>

      {nothing ? (
        <p className="mt-3 text-body text-fg-muted">{t("nothingShared")}</p>
      ) : (
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          {a.notes.all.length || a.notes.some.length ? (
            <div className="flex flex-col gap-4">
              {a.notes.all.length ? (
                <div className="flex flex-col gap-2">
                  <h3 className="eyebrow">
                    {many ? t("notesInAll") : t("notesShared", { count: a.notes.all.length })}
                  </h3>
                  {chips(
                    a.notes.all.map((n) => localized(n, "name", locale) ?? n.slug),
                    true,
                  )}
                </div>
              ) : null}
              {a.notes.some.length ? (
                <div className="flex flex-col gap-2">
                  <h3 className="eyebrow">{t("notesInSome")}</h3>
                  {chips(
                    a.notes.some.map((n) => localized(n, "name", locale) ?? n.slug),
                    false,
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {a.accords.all.length || a.accords.some.length ? (
            <div className="flex flex-col gap-4">
              {a.accords.all.length ? (
                <div className="flex flex-col gap-2">
                  <h3 className="eyebrow">{many ? t("accordsInAll") : t("accordsShared")}</h3>
                  {chips(a.accords.all.map(accordLabel), true)}
                </div>
              ) : null}
              {a.accords.some.length ? (
                <div className="flex flex-col gap-2">
                  <h3 className="eyebrow">{t("accordsInSome")}</h3>
                  {chips(a.accords.some.map(accordLabel), false)}
                </div>
              ) : null}
            </div>
          ) : null}

          {facts.length ? (
            <dl className="flex flex-col gap-3 lg:col-span-2">
              {facts.map((fact) => (
                <div key={fact.label} className="flex flex-wrap items-baseline gap-x-3">
                  <dt className="eyebrow">{fact.label}</dt>
                  <dd className="text-body font-medium">{fact.body}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      )}

      {a.withoutNotes.length || a.withoutAccords.length ? (
        <ul className="mt-6 flex flex-col gap-1 border-t border-line pt-4 text-xs text-fg-faint">
          {a.withoutNotes.length ? (
            <li>{t("withoutNotes", { names: a.withoutNotes.map(nameOf).join(", ") })}</li>
          ) : null}
          {a.withoutAccords.length ? (
            <li>{t("withoutAccords", { names: a.withoutAccords.map(nameOf).join(", ") })}</li>
          ) : null}
        </ul>
      ) : null}
    </section>
  );
}
