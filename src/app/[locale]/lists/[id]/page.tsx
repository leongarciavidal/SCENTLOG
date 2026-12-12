import { DemoBadge } from "@/components/demo/DemoBadge";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";

import { FragranceCard } from "@/components/fragrance/FragranceCard";
import { Avatar } from "@/components/profile/Avatar";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { RatingStars } from "@/components/ui/RatingStars";
import { getCurrentUser } from "@/features/auth/session";
import { ListCover } from "@/features/lists/components/ListCover";
import { ListLikeButton } from "@/features/lists/components/ListLikeButton";
import { ListVideoLink } from "@/features/lists/components/ListVideoLink";
import { ShareList } from "@/features/lists/components/ShareList";
import {
  getCreatorRatings,
  getListById,
  getListItems,
  hasLikedList,
} from "@/features/lists/queries";
import { listShareDescription } from "@/features/lists/seo";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { alternatesFor, openGraphFor } from "@/lib/seo";

type Props = PageProps<"/[locale]/lists/[id]">;

async function load(id: string) {
  return z.uuid().safeParse(id).success ? getListById(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const list = await load(id);
  if (!list) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Lists" });
  const author = list.author.display_name || list.author.username;
  const title = t("metaListTitle", { title: list.title, name: author });
  const description = listShareDescription(list, {
    fallback: t("metaListDescription", { count: list.item_count, name: author }),
  });
  // Uploaded cover, or a typographic image generated from the list itself.
  const image =
    list.cover_image_url ??
    `/api/og/lists/${list.id}?locale=${locale}&v=${Date.parse(list.updated_at)}`;

  return {
    title,
    description,
    alternates: alternatesFor(locale, `/lists/${id}`),
    openGraph: {
      ...openGraphFor(locale, { title, description, image }),
      type: "article",
      url: `/${locale}/lists/${id}`,
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    // Private lists and demo accounts' lists stay out of search engines.
    robots: list.is_public && !list.author.is_demo ? undefined : { index: false, follow: false },
  };
}

export default async function ListPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  // The list and its items load together (items are only read once the
  // list itself is known to exist and be visible).
  const valid = z.uuid().safeParse(id).success;
  const [list, t, format, viewer, items] = await Promise.all([
    load(id),
    getTranslations("Lists"),
    getFormatter(),
    getCurrentUser(),
    valid ? getListItems(id) : [],
  ]);
  if (!list) notFound();
  const [liked, ratings] = await Promise.all([
    hasLikedList(viewer?.id, list.id),
    getCreatorRatings(
      list.user_id,
      items.map((item) => item.fragrance.id),
    ),
  ]);
  const isOwn = viewer?.id === list.user_id;
  const author = list.author.display_name || list.author.username;
  const date = (value: string) => format.dateTime(new Date(value), { dateStyle: "medium" });
  // Edits within the first minute are part of creating the list.
  const edited = new Date(list.updated_at).getTime() - new Date(list.created_at).getTime() > 60_000;

  return (
    <>
      <section className="border-b border-line">
        <Container className="grid gap-8 py-8 sm:py-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-6">
            <div className="border border-line">
              <ListCover list={list} large />
            </div>
          </div>

          <div className="flex flex-col justify-end gap-6 lg:col-span-6">
            <Link
              href={`/${list.author.username}`}
              className="group relative z-10 flex items-center gap-3 self-start"
            >
              <Avatar url={list.author.avatar_url} name={author} size="sm" />
              <span className="flex flex-col">
                <span className="eyebrow">{t("listBy")}</span>
                <span className="text-sm text-fg group-hover:text-accent">{author}</span>
              </span>
            </Link>
            {list.author.is_demo ? <DemoBadge className="-mt-4 self-start" /> : null}

            <h1 className="text-h1 text-balance">{list.title}</h1>

            {list.description ? (
              <p className="max-w-xl leading-relaxed whitespace-pre-line text-fg-muted">
                {list.description}
              </p>
            ) : null}

            <dl className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-faint">
              <div>
                <dt className="sr-only">{t("items")}</dt>
                <dd>{t("count", { count: list.item_count })}</dd>
              </div>
              <span aria-hidden="true">·</span>
              <div>
                <dt className="sr-only">{t("createdLabel")}</dt>
                <dd>
                  <time dateTime={list.created_at}>
                    {t("created", { date: date(list.created_at) })}
                  </time>
                </dd>
              </div>
              {edited ? (
                <>
                  <span aria-hidden="true">·</span>
                  <div>
                    <dt className="sr-only">{t("updatedLabel")}</dt>
                    <dd>
                      <time dateTime={list.updated_at}>
                        {t("updated", { date: date(list.updated_at) })}
                      </time>
                    </dd>
                  </div>
                </>
              ) : null}
              {!list.is_public ? (
                <span className="border border-line-strong px-1.5 py-0.5 text-[0.625rem] tracking-[0.08em] uppercase">
                  {t("private")}
                </span>
              ) : null}
            </dl>

            {list.video_url ? (
              <ListVideoLink
                url={list.video_url}
                title={list.video_title}
                platform={list.video_platform}
              />
            ) : null}

            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
              {viewer && !isOwn && list.is_public ? (
                <ListLikeButton listId={list.id} liked={liked} count={list.like_count} />
              ) : (
                <span className="text-sm text-fg-faint">
                  {t("likes", { count: list.like_count })}
                </span>
              )}
              {isOwn ? (
                <Link
                  href={`/lists/${list.id}/edit`}
                  className={buttonClasses("secondary", undefined, "sm")}
                >
                  {t("edit")}
                </Link>
              ) : null}
            </div>
            {list.is_public ? (
              <ShareList listId={list.id} title={list.title} />
            ) : isOwn ? (
              <p className="text-xs text-fg-faint">{t("privateShareHint")}</p>
            ) : null}
          </div>
        </Container>
      </section>

      <Container className="py-10 sm:py-12">
        {items.length === 0 ? (
          <p className="text-h3 text-fg-muted">{isOwn ? t("emptyListOwn") : t("emptyList")}</p>
        ) : (
          <ol className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((item, index) => {
              const rating = ratings.get(item.fragrance.id);
              return (
                <li key={item.fragrance.id} className="flex flex-col gap-3">
                  {list.is_ranked ? (
                    <span className="text-h3 text-fg-faint tabular-nums">{index + 1}</span>
                  ) : null}
                  <FragranceCard
                    fragrance={item.fragrance}
                    meta={
                      rating === undefined ? undefined : (
                        <>
                          <RatingStars
                            rating={rating}
                            label={t("creatorRating", {
                              name: author,
                              rating: format.number(rating, { maximumFractionDigits: 1 }),
                            })}
                          />
                          <span className="truncate">@{list.author.username}</span>
                        </>
                      )
                    }
                  />
                  {item.note ? (
                    <p className="border-l border-accent pl-3 text-sm leading-relaxed text-fg-muted">
                      {item.note}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
          <Link
            href={`/${list.author.username}/lists`}
            className="link-underline text-sm text-fg-muted"
          >
            {t("moreFrom", { name: author })} →
          </Link>
        </div>
      </Container>
    </>
  );
}
