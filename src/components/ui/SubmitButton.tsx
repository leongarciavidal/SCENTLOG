"use client";

import { useTranslations } from "next-intl";
import type { ComponentPropsWithoutRef } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "./Button";

/** Submit button that disables itself while its form is being sent. */
export function SubmitButton({
  children,
  disabled,
  ...props
}: Omit<ComponentPropsWithoutRef<typeof Button>, "type">) {
  const { pending } = useFormStatus();
  const t = useTranslations("Forms");

  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      aria-disabled={pending || disabled}
      {...props}
    >
      {pending ? (
        <>
          <span
            aria-hidden="true"
            className="size-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent motion-reduce:hidden"
          />
          {t("submitting")}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
