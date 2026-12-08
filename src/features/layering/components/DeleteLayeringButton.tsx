"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { Button } from "@/components/ui/Button";
import { useRouter } from "@/i18n/navigation";

import { deleteLayering } from "../actions";

export function DeleteLayeringButton({ layeringId }: { layeringId: string }) {
  const t = useTranslations("Layering");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      disabled={pending}
      className="text-danger hover:text-danger"
      onClick={() => {
        if (!window.confirm(t("deleteConfirm"))) return;
        startTransition(async () => {
          const result = await deleteLayering(layeringId);
          if (result.ok)
            router.push(result.username ? `/${result.username}/layering` : "/layering");
        });
      }}
    >
      {t("delete")}
    </Button>
  );
}
