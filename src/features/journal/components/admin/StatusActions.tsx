"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { Button } from "@/components/ui/Button";

import { setArticleStatus, type StatusActionState } from "../../actions";
import type { NewsStatus } from "../../categories";

/** Which moves make sense from each status. */
const NEXT: Record<NewsStatus, NewsStatus[]> = {
  pending: ["approved", "rejected"],
  approved: ["published", "pending", "rejected"],
  published: ["archived"],
  rejected: ["pending"],
  archived: ["published", "pending"],
};

const ACTION_KEY: Record<NewsStatus, "toPending" | "approve" | "publish" | "reject" | "archive"> = {
  pending: "toPending",
  approved: "approve",
  published: "publish",
  rejected: "reject",
  archived: "archive",
};

function StatusButton({ articleId, to }: { articleId: string; to: NewsStatus }) {
  const t = useTranslations("JournalAdmin");
  const tf = useTranslations("Forms.errors");
  const [state, action, pending] = useActionState(
    setArticleStatus.bind(null, articleId, to),
    {} as StatusActionState,
  );
  return (
    <form action={action} className="flex flex-col gap-2">
      <Button
        type="submit"
        size="sm"
        variant={to === "published" || to === "approved" ? "primary" : "secondary"}
        disabled={pending}
      >
        {t(`actions.${ACTION_KEY[to]}`)}
      </Button>
      {state.error ? (
        <p role="alert" className="max-w-xs text-xs text-danger">
          {tf(state.error)}
        </p>
      ) : null}
    </form>
  );
}

export function StatusActions({ articleId, status }: { articleId: string; status: NewsStatus }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      {NEXT[status].map((to) => (
        <StatusButton key={to} articleId={articleId} to={to} />
      ))}
    </div>
  );
}
