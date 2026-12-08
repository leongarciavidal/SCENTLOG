import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { Container } from "@/components/ui/Container";
import { requireUser } from "@/features/auth/session";
import { LayeringCreator } from "@/features/layering/components/LayeringCreator";
import { getLayeringSeed } from "@/features/layering/queries";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/layering/new">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Layering" });
  return { title: t("newTitle"), robots: { index: false } };
}

export default async function NewLayeringPage({
  params,
  searchParams,
}: PageProps<"/[locale]/layering/new">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const raw = (await searchParams).with;
  const withId = z.uuid().safeParse(Array.isArray(raw) ? raw[0] : raw);
  await requireUser(
    locale,
    `/${locale}/layering/new${withId.success ? `?with=${withId.data}` : ""}`,
  );
  const [t, seed] = await Promise.all([
    getTranslations("Layering"),
    withId.success ? getLayeringSeed(withId.data) : null,
  ]);

  return (
    <Container className="py-10 sm:py-12">
      <header className="mb-10 flex max-w-2xl flex-col gap-4 border-b border-rule pb-6">
        <p className="eyebrow text-accent">{t("eyebrow")}</p>
        <h1 className="text-h1">{t("newTitle")}</h1>
        <p className="leading-relaxed text-fg-muted">{t("intro")}</p>
      </header>
      <LayeringCreator
        initial={
          seed
            ? {
                items: [
                  {
                    id: seed.id,
                    name: seed.name,
                    brand: seed.brand.name,
                    concentration: seed.concentration,
                  },
                ],
              }
            : undefined
        }
      />
    </Container>
  );
}
