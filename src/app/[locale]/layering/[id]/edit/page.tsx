import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { Container } from "@/components/ui/Container";
import { requireUser } from "@/features/auth/session";
import { DeleteLayeringButton } from "@/features/layering/components/DeleteLayeringButton";
import { LayeringCreator } from "@/features/layering/components/LayeringCreator";
import { getLayeringById } from "@/features/layering/queries";
import type { Locale } from "@/i18n/routing";

type Props = PageProps<"/[locale]/layering/[id]/edit">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Layering" });
  return { title: t("editTitle"), robots: { index: false } };
}

export default async function EditLayeringPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  if (!z.uuid().safeParse(id).success) notFound();
  const viewer = await requireUser(locale, `/${locale}/layering/${id}/edit`);
  const layering = await getLayeringById(id);
  if (!layering || layering.user_id !== viewer.id) notFound();
  const t = await getTranslations("Layering");

  return (
    <Container className="py-10 sm:py-12">
      <header className="mb-10 flex flex-col gap-4 border-b border-rule pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-4">
          <p className="eyebrow text-accent">{t("eyebrow")}</p>
          <h1 className="text-h1">{t("editTitle")}</h1>
        </div>
        <DeleteLayeringButton layeringId={layering.id} />
      </header>
      <LayeringCreator
        layeringId={layering.id}
        initial={{
          title: layering.title,
          description: layering.description ?? "",
          application: layering.application ?? "",
          isPublic: layering.is_public,
          items: layering.items.map((item) => ({
            id: item.fragrance.id,
            name: item.fragrance.name,
            brand: item.fragrance.brand.name,
            concentration: item.fragrance.concentration,
            percentage: item.percentage,
          })),
        }}
      />
    </Container>
  );
}
