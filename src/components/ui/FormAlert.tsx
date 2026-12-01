"use client";

import { useTranslations } from "next-intl";

import type { FormState } from "@/lib/forms";

/** Form-level message: an error (e.g. wrong password) or a success notice. */
export function FormAlert({ state }: { state: FormState }) {
  const t = useTranslations("Forms");

  if (state.status === "error" && state.formError) {
    return (
      <p
        role="alert"
        className="rounded-sm border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm text-fg"
      >
        {t(`errors.${state.formError}`)}
      </p>
    );
  }
  if (state.status === "success" && state.success) {
    return (
      <p
        role="status"
        className="rounded-sm border border-accent/40 bg-accent/10 px-3 py-2.5 text-sm text-fg"
      >
        {t(`success.${state.success}`)}
      </p>
    );
  }
  return null;
}
