"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

import { saveBrandLogo, type BrandLogoResult } from "../actions";
import type { BrandLogo } from "../logo";

/** One logo shown on a fixed light or dark swatch, whatever the site theme. */
function Swatch({ src, dark, whiten }: { src: string; dark: boolean; whiten: boolean }) {
  const t = useTranslations("BrandsAdmin");
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={cn(
        "flex h-14 w-36 items-center justify-center rounded-md px-3",
        dark ? "bg-[#111]" : "bg-white",
      )}
    >
      {failed ? (
        <span className={cn("text-[0.625rem]", dark ? "text-white/60" : "text-black/50")}>
          {t("noImage")}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- hotlinked logo, never optimised
        <img
          src={src}
          alt=""
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          onError={() => setFailed(true)}
          className={cn(
            "max-h-8 w-auto max-w-full object-contain",
            whiten && "brightness-0 invert",
          )}
        />
      )}
    </div>
  );
}

export function BrandLogoPreview({ logo }: { logo: BrandLogo | null }) {
  const t = useTranslations("BrandsAdmin");
  if (!logo) return <p className="text-xs text-fg-faint">{t("noLogo")}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      <Swatch key={`l-${logo.onLight}`} src={logo.onLight} dark={false} whiten={false} />
      <Swatch key={`d-${logo.onDark}`} src={logo.onDark} dark whiten={logo.whitenOnDark} />
    </div>
  );
}

/** Inline admin controls for one brand's logo. */
export function BrandLogoEditor({
  brandId,
  slug,
  source,
  domain,
  logoUrl,
  logoDarkUrl,
  domainPlaceholder,
}: {
  brandId: string;
  slug: string;
  source: string;
  domain: string | null;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  domainPlaceholder: string | null;
}) {
  const t = useTranslations("BrandsAdmin");
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<BrandLogoResult | null>(null);
  const [mode, setMode] = useState(source);
  const field = "h-8 min-w-0 rounded-md border border-line-strong bg-surface px-2 text-xs text-fg";

  return (
    <form
      action={(fd) => startTransition(async () => setResult(await saveBrandLogo(fd)))}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="brandId" value={brandId} />
      <input type="hidden" name="slug" value={slug} />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`source-${brandId}`}>
          {t("sourceLabel")}
        </label>
        <select
          id={`source-${brandId}`}
          name="source"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className={field}
        >
          <option value="brandfetch">{t("sources.brandfetch")}</option>
          <option value="official">{t("sources.official")}</option>
          <option value="none">{t("sources.none")}</option>
        </select>
        <label className="sr-only" htmlFor={`domain-${brandId}`}>
          {t("domainLabel")}
        </label>
        <input
          id={`domain-${brandId}`}
          name="domain"
          defaultValue={domain ?? ""}
          placeholder={domainPlaceholder ?? t("domainLabel")}
          className={cn(field, "w-40", mode !== "brandfetch" && "hidden")}
        />
        <Button type="submit" size="sm" disabled={pending}>
          {t("save")}
        </Button>
      </div>
      <div className={cn("flex flex-col gap-2 sm:flex-row", mode !== "official" && "hidden")}>
        <label className="sr-only" htmlFor={`url-${brandId}`}>
          {t("urlLabel")}
        </label>
        <input
          id={`url-${brandId}`}
          name="logoUrl"
          type="url"
          inputMode="url"
          defaultValue={logoUrl ?? ""}
          placeholder={t("urlLabel")}
          className={cn(field, "flex-1")}
        />
        <label className="sr-only" htmlFor={`dark-${brandId}`}>
          {t("darkUrlLabel")}
        </label>
        <input
          id={`dark-${brandId}`}
          name="logoDarkUrl"
          type="url"
          inputMode="url"
          defaultValue={logoDarkUrl ?? ""}
          placeholder={t("darkUrlLabel")}
          className={cn(field, "flex-1")}
        />
      </div>
      <p role="status" className="text-xs text-fg-muted">
        {result ? (result.ok ? t("saved") : t(`errors.${result.error}`)) : null}
      </p>
    </form>
  );
}
