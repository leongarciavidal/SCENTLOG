import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { Avatar } from "@/components/profile/Avatar";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { getCurrentUser } from "@/features/auth/session";
import { CompositionBar } from "@/features/layering/components/CompositionBar";
import { LayeringActions } from "@/features/layering/components/LayeringActions";
import {
  getLayeringById,
  getLayeringFragrances,
  getViewerLayeringState,
} from "@/features/layering/queries";
import { LAYER_TONES } from "@/features/layering/schemas";
import { ShareList } from "@/features/lists/components/ShareList";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { alternatesFor, openGraphFor } from "@/lib/seo";

type Props = PageProps<"/[locale]/layering/[id]">;

async function load(id: string) {
  return z.uuid().safeParse(id).success ? getLayeringById(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const layering = await load(id);
  if (!layering) return {};
  const author = layering.author.display_name || layering.author.username;
  const mix = layering.items
    .map((i) => `${i.fragrance.brand.name} ${i.fragrance.name} ${i.percentage} %`)
    .join(" + ");
  const title = `${layering.title} · ${author}`;
  const description = (layering.description || mix).slice(0, 200);
  return {
    title,
    description,
    alternates: alternatesFor(locale, `/layering/${id}`),
    openGraph: { ...openGraphFor(locale, { title, description }), type: "article" },
    robots: layering.is_public ? undefined : { index: false, follow: false },
  };
}

export default async function LayeringDetailPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  const layering = await load(id);
  if (!layering) notFound();

  const [t, format, viewer, fragrances] = await Promise.all([
    getTranslations("Layering"),
    getFormatter(),
    getCurrentUser(),
    getLayeringFragrances(layering.id),
  ]);
  const state = await getViewerLayeringState(layering.id, viewer?.id ?? null);
  const isOwn = viewer?.id === layering.user_id;
  const author = layering.author.display_name || layering.author.username;
  const parts = layering.items.map((item) => ({
    key: item.fragrance.id,
    label: `${item.fragrance.brand.name} ${item.fragrance.name}`,
    percentage: item.percentage,
  }));

  return (
    <>
      <section className="border-b border-line">
        <Container className="grid gap-10 py-10 sm:py-12 lg:grid-cols-12 lg:gap-14">
          <div className="flex flex-col gap-6 lg:col-span-7">
            <Link href="/layering" className="eyebrow self-start text-accent hover:underline">
              {t("eyebrow")}
            </Link>
            <h1 className="text-h1 text-balance">{layering.title}</h1>
            <Link
              href={`/${layering.author.username}`}
              className="group flex items-center gap-3 self-start"
            >
              <Avatar url={layering.author.avatar_url} name={author} size="sm" />
              <span className="text-sm text-fg-muted group-hover:text-accent">
                {t("by", { name: author })}
              </span>
              <span className="text-xs text-fg-faint">
                ·{" "}
                <time dateTime={layering.created_at}>
                  {format.dateTime(new Date(layering.created_at), { dateStyle: "medium" })}
                </time>
              </span>
              {!layering.is_public ? (
                <span className="border border-line-strong px-1.5 py-0.5 text-[0.625rem] tracking-[0.08em] text-fg-muted uppercase">
                  {t("private")}
                </span>
              ) : null}
            </Link>

            {layering.description ? (
              <div className="flex flex-col gap-2">
                <h2 className="eyebrow">{t("about")}</h2>
                <p className="max-w-xl leading-relaxed whitespace-pre-line text-fg-muted">
                  {layering.description}
                </p>
              </div>
            ) : null}
            {layering.application ? (
              <div className="flex flex-col gap-2">
                <h2 className="eyebrow">{t("howTo")}</h2>
                <p className="max-w-xl leading-relaxed whitespace-pre-line text-fg-muted">
                  {layering.application}
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {viewer && layering.is_public ? (
                <LayeringActions
                  layeringId={layering.id}
                  liked={state.liked}
                  saved={state.saved}
                  likeCount={layering.like_count}
                  saveCount={layering.save_count}
                />
              ) : !viewer ? (
                <>
                  <p className="text-sm text-fg-faint">
                    {t("likes", { count: layering.like_count })} ·{" "}
                    {t("saves", { count: layering.save_count })}
                  </p>
                  <Link
                    href={`/login?next=${encodeURIComponent(`/${locale}/layering/${layering.id}`)}`}
                    className="text-sm text-accent hover:underline"
                  >
                    {t("loginToInteract")}
                  </Link>
                </>
              ) : null}
              {isOwn ? (
                <Link href={`/layering/${layering.id}/edit`} className={buttonClasses("secondary")}>
                  {t("edit")}
                </Link>
              ) : null}
            </div>
            {layering.is_public ? (
              <ShareList
                listId={layering.id}
                path={`/layering/${layering.id}`}
                title={layering.title}
              />
            ) : null}
          </div>

          <aside className="lg:col-span-5">
            <div className="flex flex-col gap-6 rounded-md border border-line bg-surface p-6">
              <p className="eyebrow text-accent">{t("composition")}</p>
              <CompositionBar parts={parts} label={t("composition")} legend size="lg" />
              <p className="text-xs text-fg-faint">
                {t("fragrances", { count: layering.item_count })}
              </p>
            </div>
          </aside>
        </Container>
      </section>

      <Container className="py-10 sm:py-12">
        <ol className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
          {fragrances.map((item, i) => (
            <li key={item.fragrance.id} className="flex flex-col gap-3">
              <p className="flex items-center gap-2 font-mono text-sm tabular-nums">
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: LAYER_TONES[i % LAYER_TONES.length] }}
                />
                {item.percentage} %
              </p>
              <FragranceCard fragrance={item.fragrance} />
            </li>
          ))}
        </ol>
      </Container>
    </>
  );
}
