"use client";

import { useTranslations } from "next-intl";
import { useId, type ComponentPropsWithoutRef } from "react";

import type { ErrorCode } from "@/lib/forms";
import { cn } from "@/lib/utils";

const CONTROL =
  "w-full rounded-md border border-line-strong bg-surface px-3 text-body text-fg placeholder:text-fg-faint hover:border-fg-faint focus:border-accent focus:ring-2 focus:ring-accent/25 focus:outline-none aria-invalid:border-danger sm:text-sm";

type BaseProps = {
  label: string;
  hint?: string;
  error?: ErrorCode;
};

function useFieldIds(error?: ErrorCode, hint?: string) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return {
    id,
    hintId,
    errorId,
    describedBy: [errorId, hintId].filter(Boolean).join(" ") || undefined,
  };
}

function FieldShell({
  id,
  label,
  hint,
  hintId,
  error,
  errorId,
  children,
}: BaseProps & { id: string; hintId?: string; errorId?: string; children: React.ReactNode }) {
  const t = useTranslations("Forms.errors");
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-secondary font-medium text-fg-muted">
        {label}
      </label>
      {children}
      {error ? (
        <p id={errorId} className="text-secondary text-danger">
          {t(error)}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-fg-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Labelled text input with accessible hint and error message. */
export function Field({
  label,
  hint,
  error,
  className,
  ...props
}: BaseProps & ComponentPropsWithoutRef<"input">) {
  const ids = useFieldIds(error, hint);
  return (
    <FieldShell {...ids} label={label} hint={hint} error={error}>
      <input
        id={ids.id}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        className={cn(CONTROL, "h-10", className)}
        {...props}
      />
    </FieldShell>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  className,
  ...props
}: BaseProps & ComponentPropsWithoutRef<"textarea">) {
  const ids = useFieldIds(error, hint);
  return (
    <FieldShell {...ids} label={label} hint={hint} error={error}>
      <textarea
        id={ids.id}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        className={cn(CONTROL, "min-h-28 resize-y py-2.5 leading-relaxed", className)}
        {...props}
      />
    </FieldShell>
  );
}

export function SelectField({
  label,
  hint,
  error,
  className,
  children,
  ...props
}: BaseProps & ComponentPropsWithoutRef<"select">) {
  const ids = useFieldIds(error, hint);
  return (
    <FieldShell {...ids} label={label} hint={hint} error={error}>
      <select
        id={ids.id}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy}
        className={cn(CONTROL, "h-10", className)}
        {...props}
      >
        {children}
      </select>
    </FieldShell>
  );
}
