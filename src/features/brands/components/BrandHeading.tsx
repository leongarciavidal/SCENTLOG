"use client";

import { useCallback, useState } from "react";

import { cn } from "@/lib/utils";

import type { BrandLogo as BrandLogoData } from "../logo";
import { BrandLogo } from "./BrandLogo";

type Props = {
  name: string;
  logo: BrandLogoData | null;
  className?: string;
};

/**
 * A brand page's <h1>: the brand's logo when there is one, its written name
 * otherwise. Never both, and never an empty space or placeholder.
 *
 * The name is always inside the heading. With a logo it is visually hidden
 * (still read by screen readers and search engines); if the logo has no URL
 * or fails to load, the name is shown instead, exactly as before.
 */
export function BrandHeading({ name, logo, className }: Props) {
  const [failed, setFailed] = useState(false);
  const onMissing = useCallback(() => setFailed(true), []);
  const withLogo = logo !== null && !failed;

  return (
    <h1 className={cn("text-display leading-none text-balance", className)}>
      <span className={withLogo ? "sr-only" : undefined}>{name}</span>
      {withLogo ? (
        <BrandLogo
          key={logo.onLight}
          logo={logo}
          optical
          onMissing={onMissing}
          // A fixed-height area, the logo centred in it: every brand header has
          // the same rhythm whatever the shape of its logo.
          className="h-18 max-w-full [--logo-scale:0.72] sm:h-24 sm:[--logo-scale:0.88] lg:h-28 lg:[--logo-scale:1]"
        />
      ) : null}
    </h1>
  );
}
