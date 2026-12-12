import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentProfile, requireUser } from "@/features/auth/session";
import { DemoFillForm } from "@/features/demo/components/DemoFillForm";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";

type Props = PageProps<"/[locale]/admin/demo">;

type Coverage = {
  fragrances: number;
  eligible: number;
  curated: number;
  authentic_rated: number;
  demo_rated: number;
  reviewed: number;
  demo_reviewed: number;
  listed: number;
  no_content: number;
  eligible_unrated: number;
  curated_unreviewed: number;
  demo_profiles: number;
  demo_personas: number;
  demo_ratings: number;
  demo_reviews: number;
  demo_lists: number;
  demo_comments: number;
  demo_follows: number;
  authentic_profiles: number;
  test_profiles: number;
  by_segment: Record<string, { total: number; demo_rated: number; reviewed: number }> | null;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "DemoAdmin" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/**
 * Internal panel for demo content: catalogue coverage, what is missing, and a
 * controlled batch of the demo rating generator. Admins only (404 otherwise);
 * the database checks is_admin() again.
 */
export default async function DemoAdminPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireUser(locale, `/${locale}/admin/demo`);
  const profile = await getCurrentProfile();
  if (!profile?.is_admin) notFound();

  const supabase = await createClient();
  const [t, format, coverageRes, gapsRes] = await Promise.all([
    getTranslations("DemoAdmin"),
    getFormatter(),
    supabase.rpc("admin_demo_coverage"),
    // Fragrances with olfactory data (needed to write a review honestly) and no review yet.
    supabase
      .from("fragrances")
      .select("slug, name, concentration, brand:brands!inner ( name )")
      .not("accords", "eq", "{}")
      .eq("review_count", 0)
      .order("demo_rating_count", { ascending: false })
      .order("slug")
      .limit(24),
  ]);
  const c = coverageRes.data as unknown as Coverage | null;
  if (!c) return null;

  const pct = (n: number, d: number) =>
    d ? format.number(n / d, { style: "percent", maximumFractionDigits: 1 }) : "—";
  const n = (v: number) => format.number(v);

  const catalogue: [string, number, string | null][] = [
    ["fragrances", c.fragrances, null],
    ["demoRated", c.demo_rated, pct(c.demo_rated, c.fragrances)],
    ["authenticRated", c.authentic_rated, pct(c.authentic_rated, c.fragrances)],
    ["reviewed", c.reviewed, pct(c.reviewed, c.fragrances)],
    ["listed", c.listed, pct(c.listed, c.fragrances)],
    ["noContent", c.no_content, pct(c.no_content, c.fragrances)],
  ];
  const demo: [string, number][] = [
    ["demoProfiles", c.demo_profiles],
    ["demoRatings", c.demo_ratings],
    ["demoReviews", c.demo_reviews],
    ["demoLists", c.demo_lists],
    ["demoComments", c.demo_comments],
    ["demoFollows", c.demo_follows],
    ["authenticProfiles", c.authentic_profiles],
    ["testProfiles", c.test_profiles],
  ];

  return (
    <Container className="flex flex-col gap-12 py-10 sm:py-12">
      <div className="flex flex-col gap-2 border-b border-line pb-6">
        <p className="eyebrow text-accent">{t("eyebrow")}</p>
        <h1 className="text-h1">{t("title")}</h1>
        <p className="max-w-2xl text-secondary text-fg-muted">{t("intro")}</p>
      </div>

      <section className="flex flex-col gap-5" aria-labelledby="demo-coverage">
        <h2 id="demo-coverage" className="text-h3">
          {t("coverage")}
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          {catalogue.map(([key, value, extra]) => (
            <div key={key} className="flex flex-col gap-1 border-t border-line pt-2">
              <dt className="eyebrow order-2 text-[0.625rem]">
                {t(`stats.${key}` as "stats.fragrances")}
              </dt>
              <dd className="numeral order-1 text-h2 leading-none">
                {n(value)}
                {extra ? <span className="ml-2 text-sm text-fg-muted">{extra}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-fg-muted">
          {t("eligibleNote", {
            eligible: n(c.eligible),
            unrated: n(c.eligible_unrated),
            curated: n(c.curated),
            unreviewed: n(c.curated_unreviewed),
          })}
        </p>
      </section>

      {c.by_segment ? (
        <section className="flex flex-col gap-4" aria-labelledby="demo-segments">
          <h2 id="demo-segments" className="text-h3">
            {t("bySegment")}
          </h2>
          <table className="w-full max-w-2xl text-sm">
            <thead>
              <tr className="border-b border-line text-left text-fg-muted">
                <th className="py-2 font-normal">{t("segment")}</th>
                <th className="py-2 text-right font-normal">{t("stats.fragrances")}</th>
                <th className="py-2 text-right font-normal">{t("stats.demoRated")}</th>
                <th className="py-2 text-right font-normal">{t("stats.reviewed")}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(c.by_segment).map(([seg, v]) => (
                <tr key={seg} className="border-b border-line">
                  <td className="py-2">{seg}</td>
                  <td className="py-2 text-right tabular-nums">{n(v.total)}</td>
                  <td className="py-2 text-right tabular-nums">
                    {n(v.demo_rated)}{" "}
                    <span className="text-fg-faint">{pct(v.demo_rated, v.total)}</span>
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {n(v.reviewed)}{" "}
                    <span className="text-fg-faint">{pct(v.reviewed, v.total)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <section className="flex flex-col gap-5" aria-labelledby="demo-content">
        <h2 id="demo-content" className="text-h3">
          {t("demoContent")}
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
          {demo.map(([key, value]) => (
            <div key={key} className="flex flex-col gap-1 border-t border-line pt-2">
              <dt className="eyebrow order-2 text-[0.625rem]">
                {t(`stats.${key}` as "stats.fragrances")}
              </dt>
              <dd className="numeral order-1 text-h2 leading-none">{n(value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="demo-fill">
        <h2 id="demo-fill" className="text-h3">
          {t("fillTitle")}
        </h2>
        <p className="max-w-2xl text-sm text-fg-muted">
          {t("fillIntro", { personas: n(c.demo_personas) })}
        </p>
        <DemoFillForm />
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="demo-gaps">
        <h2 id="demo-gaps" className="text-h3">
          {t("gapsTitle")}
        </h2>
        <p className="max-w-2xl text-sm text-fg-muted">{t("gapsIntro")}</p>
        <ul className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {(gapsRes.data ?? []).map((f) => (
            <li key={f.slug}>
              <Link href={`/fragrances/${f.slug}`} className="hover:text-accent">
                <span className="text-fg-muted">{f.brand.name}</span> · {f.name}{" "}
                <span className="text-xs text-fg-faint uppercase">{f.concentration}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
