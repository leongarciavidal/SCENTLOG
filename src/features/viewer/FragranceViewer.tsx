"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { buttonClasses } from "@/components/ui/Button";
import { DiaryPanel } from "@/features/diary/components/DiaryPanel";
import { FragranceImageAdmin } from "@/features/fragrances/components/FragranceImageAdmin";
import { AddToListMenu } from "@/features/lists/components/AddToListMenu";
import { FragranceLikeButton } from "@/features/logs/components/FragranceLikeButton";
import { LogForm } from "@/features/logs/components/LogForm";
import { RatingWidget } from "@/features/ratings/components/RatingWidget";
import { deleteReview } from "@/features/reviews/actions";
import { DeleteButton } from "@/features/reviews/components/DeleteButton";
import { LikeButton } from "@/features/reviews/components/LikeButton";
import { ReviewEditor } from "@/features/reviews/components/ReviewEditor";
import { Link } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";

import { loadFragranceViewerState, type FragranceViewerState } from "./fragrance-state";
import { useViewer, VIEWER_REFRESH_EVENT, type Viewer } from "./ViewerProvider";

/**
 * The parts of a fragrance page that belong to the visitor. The page around
 * them is the same for everyone (and cached); these islands fill in once the
 * browser knows who is looking:
 *   unknown   – still checking the session: a quiet placeholder
 *   anonymous – invitations to sign in
 *   ready     – the member's own rating, collection entry, review, lists…
 */
type Status = "unknown" | "anonymous" | "loading" | "ready";
type Ctx = {
  status: Status;
  viewer: Viewer | null;
  state: FragranceViewerState | null;
  fragranceId: string;
  slug: string;
  loginHref: string;
};

const FragranceViewerContext = createContext<Ctx | null>(null);

function useFragranceViewer() {
  const ctx = useContext(FragranceViewerContext);
  if (!ctx) throw new Error("FragranceViewer islands need a FragranceViewerProvider");
  return ctx;
}

export function FragranceViewerProvider({
  fragranceId,
  slug,
  loginHref,
  children,
}: {
  fragranceId: string;
  slug: string;
  loginHref: string;
  children: ReactNode;
}) {
  const { status: viewerStatus, viewer } = useViewer();
  const [loaded, setLoaded] = useState<{ key: string; state: FragranceViewerState } | null>(null);
  const viewerId = viewer?.id ?? null;
  const key = viewerId ? `${viewerId}:${fragranceId}` : null;
  // Bumped after every server action (rating, review, log…): read again.
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(VIEWER_REFRESH_EVENT, bump);
    return () => window.removeEventListener(VIEWER_REFRESH_EVENT, bump);
  }, []);

  useEffect(() => {
    if (!viewerId) return;
    let cancelled = false;
    // The previous state stays on screen until the new one arrives.
    void loadFragranceViewerState(createClient(), viewerId, fragranceId).then((state) => {
      if (!cancelled) setLoaded({ key: `${viewerId}:${fragranceId}`, state });
    });
    return () => {
      cancelled = true;
    };
  }, [viewerId, fragranceId, version]);

  const state = loaded && loaded.key === key ? loaded.state : null;
  const status: Status =
    viewerStatus === "anonymous"
      ? "anonymous"
      : viewerStatus === "unknown"
        ? "unknown"
        : state
          ? "ready"
          : "loading";

  return (
    <FragranceViewerContext.Provider
      value={{ status, viewer, state, fragranceId, slug, loginHref }}
    >
      {children}
    </FragranceViewerContext.Provider>
  );
}

/** Keeps the room of a control while the visitor is not known yet. */
function Placeholder({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={`animate-pulse rounded-md bg-elevated/50 ${className}`} />
  );
}

export function ViewerImageAdmin(props: {
  slug: string;
  imageUrl: string | null;
  credit: string | null;
}) {
  const { viewer, fragranceId } = useFragranceViewer();
  if (!viewer?.is_admin) return null;
  return <FragranceImageAdmin fragranceId={fragranceId} {...props} />;
}

export function ViewerRating() {
  const t = useTranslations("Ratings");
  const { status, state, fragranceId, loginHref } = useFragranceViewer();
  if (status === "anonymous") {
    return (
      <Link href={loginHref} className="link-underline text-sm text-fg-muted">
        {t("signInToRate")}
      </Link>
    );
  }
  if (status !== "ready" || !state) return <Placeholder className="h-10 w-56" />;
  const rating = state.diaryEntry?.rating;
  return (
    <RatingWidget fragranceId={fragranceId} initial={rating == null ? null : Number(rating)} />
  );
}

export function ViewerLikes({ likeCount }: { likeCount: number }) {
  const t = useTranslations("Logs");
  const { status, state, fragranceId } = useFragranceViewer();
  if (status === "ready" && state) {
    return (
      <>
        <FragranceLikeButton fragranceId={fragranceId} liked={state.liked} count={likeCount} />
        <AddToListMenu fragranceId={fragranceId} lists={state.myLists} />
      </>
    );
  }
  if (status === "anonymous" && likeCount > 0) {
    return <span className="text-xs text-fg-faint">{t("likeCount", { count: likeCount })}</span>;
  }
  return null;
}

export function ViewerDiary() {
  const td = useTranslations("Diary");
  const tl = useTranslations("Logs");
  const { status, state, viewer, fragranceId, slug, loginHref } = useFragranceViewer();
  if (status === "anonymous") {
    return (
      <div className="flex flex-col items-start gap-4 border-y border-rule py-6">
        <h2 className="text-h2">{td("title")}</h2>
        <p className="text-fg-muted">{td("signInPrompt")}</p>
        <div className="flex flex-wrap gap-3">
          <Link href={loginHref} className={buttonClasses("primary")}>
            {td("signIn")}
          </Link>
          <Link href="/signup" className={buttonClasses("secondary")}>
            {td("join")}
          </Link>
        </div>
      </div>
    );
  }
  if (status !== "ready" || !state || !viewer) return <Placeholder className="h-72 w-full" />;
  // "Today" in the visitor's browser: the page around it may be cached.
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="flex flex-col gap-6">
      <DiaryPanel fragranceId={fragranceId} entry={state.diaryEntry} today={today} />
      <LogForm fragranceId={fragranceId} today={today} />
      {state.logs.total > 0 ? (
        <p className="folio">
          {tl("yourLogs", { count: state.logs.total })} ·{" "}
          <Link href={`/${viewer.username}/diary?fragrance=${slug}`} className="link-underline">
            {tl("viewHistory")}
          </Link>
        </p>
      ) : null}
    </div>
  );
}

export function ViewerReviewEditor() {
  const t = useTranslations("Reviews");
  const { status, state, fragranceId, loginHref } = useFragranceViewer();
  if (status === "anonymous") {
    return (
      <p className="text-sm text-fg-muted">
        <Link href={loginHref} className="link-underline text-fg">
          {t("signInPrompt")}
        </Link>
      </p>
    );
  }
  if (status !== "ready" || !state) return <Placeholder className="h-40 w-full" />;
  const rating = state.diaryEntry?.rating;
  return (
    <ReviewEditor
      fragranceId={fragranceId}
      existing={state.myReview}
      rating={rating == null ? null : Number(rating)}
    />
  );
}

/** Like button of a review, as the visitor may use it. */
export function ViewerReviewLike({
  reviewId,
  authorId,
  count,
}: {
  reviewId: string;
  authorId: string;
  count: number;
}) {
  const { status, state, viewer } = useFragranceViewer();
  const liked = Boolean(state?.likedReviewIds.has(reviewId));
  const mode =
    status === "anonymous"
      ? "signin"
      : status !== "ready" || viewer?.id === authorId
        ? "readonly"
        : "interactive";
  // Remount once the visitor is known so the button starts from their state.
  return (
    <LikeButton
      key={`${status}-${liked}`}
      reviewId={reviewId}
      liked={liked}
      count={count}
      mode={mode}
    />
  );
}

/** Edit (author) and delete (author or admin) links of a review. */
export function ViewerReviewOwnerControls({
  reviewId,
  authorId,
}: {
  reviewId: string;
  authorId: string;
}) {
  const t = useTranslations("Reviews");
  const { viewer, slug } = useFragranceViewer();
  if (!viewer) return null;
  const isOwn = viewer.id === authorId;
  return (
    <>
      {isOwn ? (
        <Link href={`/fragrances/${slug}#review`} className="folio relative z-10 hover:text-fg">
          {t("editLink")}
        </Link>
      ) : null}
      {isOwn || viewer.is_admin ? (
        <DeleteButton
          label={t("delete")}
          confirm={t("deleteConfirm")}
          action={deleteReview.bind(null, reviewId)}
        />
      ) : null}
    </>
  );
}

/** "+ Create a layering with this" goes to the creator, or to sign in first. */
export function ViewerLayeringLink({ label }: { label: string }) {
  const { viewer, fragranceId } = useFragranceViewer();
  const target = `/layering/new?with=${fragranceId}`;
  return (
    <Link
      href={viewer ? target : `/login?next=${encodeURIComponent(target)}`}
      className="link-underline text-sm text-fg-muted"
    >
      + {label}
    </Link>
  );
}

/** Shows its children to signed-in members only. */
export function SignedInOnly({ children }: { children: ReactNode }) {
  const { viewer } = useFragranceViewer();
  return viewer ? <>{children}</> : null;
}
