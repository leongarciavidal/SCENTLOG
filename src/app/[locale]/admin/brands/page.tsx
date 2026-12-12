import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { Container } from "@/components/ui/Container";
import { getCurrentProfile, requireUser } from "@/features/auth/session";
import { BrandLogoEditor, BrandLogoPreview } from "@/features/brands/components/BrandLogoEditor";
import { brandfetchClientId, domainOf, resolveBrandLogo } from "@/features/brands/logo";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";

type Props = PageProps<"/[locale]/admin/brands">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "BrandsAdmin" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/**
 * Internal panel for brand logos: preview on light and dark, and manual
 * correction when the provider's logo is wrong. Admins only (404 otherwise);
 * the database checks is_admin() again on every change.
 */
export default async function BrandsAdminPage({ params, searchParams }: Props) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireUser(locale, `/${locale}/admin/brands`);
  const profile = await getCurrentProfile();
  if (!profile?.is_admin) notFound();

  const sp = await searchParams;
  const search = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim().slice(0, 80) : null;

  const supabase = await createClient();
  let query = supabase
    .from("brands")
    .select(
      "id, slug, name, website_url, logo_source, logo_domain, logo_url, logo_dark_url, logo_updated_at",
    )
    .order("name");
  if (search) query = query.ilike("name", `%${search.replace(/[%_]/g, "")}%`);
  const [{ data: brands }, t] = await Promise.all([query, getTranslations("BrandsAdmin")]);
  const rows = brands ?? [];
  const clientId = brandfetchClientId();

  return (
    <Container className="flex flex-col gap-10 py-10 sm:py-12">
      <div className="flex flex-col gap-2 border-b border-line pb-6">
        <p className="eyebrow text-accent">{t("eyebrow")}</p>
        <h1 className="text-h1">{t("title")}</h1>
        <p className="max-w-2xl text-secondary text-fg-muted">{t("intro")}</p>
        {clientId ? null : (
          <p className="max-w-2xl rounded-md border border-line-strong px-3 py-2 text-sm text-fg">
            {t("missingClientId")}
          </p>
        )}
      </div>

      <section className="flex flex-col gap-5" aria-labelledby="brands-list-title">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="brands-list-title" className="folio">
            {t("showing", { count: rows.length })}
          </h2>
          <form className="flex gap-2" action="">
            <label htmlFor="brands-q" className="sr-only">
              {t("search")}
            </label>
            <input
              id="brands-q"
              name="q"
              defaultValue={search ?? ""}
              placeholder={t("search")}
              className="h-9 w-56 rounded-md border border-line-strong bg-surface px-3 text-sm text-fg"
            />
          </form>
        </div>

        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {rows.map((b) => {
            const logo = resolveBrandLogo(b, clientId);
            const autoDomain = domainOf(b.website_url);
            return (
              <li
                key={b.id}
                className="grid gap-3 py-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,2fr)] lg:items-start"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <Link href={`/brands/${b.slug}`} className="font-semibold hover:text-accent">
                    {b.name}
                  </Link>
                  <p className="text-xs text-fg-muted">
                    {t(`sources.${b.logo_source as "brandfetch" | "official" | "none"}`)}
                    {b.logo_source === "brandfetch"
                      ? ` · ${b.logo_domain ?? autoDomain ?? t("noDomain")}`
                      : null}
                  </p>
                </div>
                <BrandLogoPreview logo={logo} />
                <BrandLogoEditor
                  brandId={b.id}
                  slug={b.slug}
                  source={b.logo_source}
                  domain={b.logo_domain}
                  logoUrl={b.logo_url}
                  logoDarkUrl={b.logo_dark_url}
                  domainPlaceholder={autoDomain}
                />
              </li>
            );
          })}
        </ul>
      </section>
    </Container>
  );
}
