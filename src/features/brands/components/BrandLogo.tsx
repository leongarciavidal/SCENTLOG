"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import type { BrandLogo as BrandLogoData } from "../logo";

type Props = {
  logo: BrandLogoData;
  /** Height and max width of the logo box (the width follows the logo's own ratio). */
  className?: string;
};

/**
 * A brand's logo, sized by height so it keeps its original proportions.
 *
 * Two images, one per theme; CSS shows the one for the active theme
 * (data-theme on <html>), and loading="lazy" keeps the browser from fetching
 * the hidden one. Each fades in once loaded. If the dark-theme version does
 * not exist, the light-background logo is shown turned white instead; if the
 * logo does not exist at all, nothing is shown — never a broken image.
 *
 * The images load straight from their source (no next/image optimizer):
 * Brandfetch requires hotlinking, and official files are small SVG/PNG.
 */
export function BrandLogo({ logo, className }: Props) {
  const [missing, setMissing] = useState(false);
  const [darkSrc, setDarkSrc] = useState(logo.onDark);
  const [whiten, setWhiten] = useState(logo.whitenOnDark);
  const [loaded, setLoaded] = useState({ light: false, dark: false });
  const lightRef = useRef<HTMLImageElement>(null);
  const darkRef = useRef<HTMLImageElement>(null);

  const onLightError = useCallback(() => setMissing(true), []);
  const onDarkError = useCallback(() => {
    // No version for dark backgrounds: use the regular one, turned white.
    if (darkSrc !== logo.onLight) {
      setDarkSrc(logo.onLight);
      setWhiten(true);
    } else {
      setMissing(true);
    }
  }, [darkSrc, logo.onLight]);

  // An image can finish (or fail) before React attaches its handlers.
  useEffect(() => {
    const check = (img: HTMLImageElement | null, which: "light" | "dark") => {
      if (!img || !img.complete || !img.currentSrc) return;
      if (img.naturalWidth > 0) setLoaded((state) => ({ ...state, [which]: true }));
      else if (which === "light") onLightError();
      else onDarkError();
    };
    check(lightRef.current, "light");
    check(darkRef.current, "dark");
  }, [onLightError, onDarkError]);

  if (missing) return null;

  const image = "block h-full w-auto max-w-full object-contain transition-opacity duration-500";
  return (
    <span
      // The brand's name is written right next to it: the logo is decorative.
      aria-hidden="true"
      className={cn("brand-logo flex shrink-0 items-center", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={lightRef}
        src={logo.onLight}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setLoaded((state) => ({ ...state, light: true }))}
        onError={onLightError}
        className={cn("brand-logo-on-light", image, loaded.light ? "opacity-100" : "opacity-0")}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={darkRef}
        src={darkSrc}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setLoaded((state) => ({ ...state, dark: true }))}
        onError={onDarkError}
        className={cn(
          "brand-logo-on-dark",
          image,
          whiten && "brightness-0 invert",
          loaded.dark ? "opacity-100" : "opacity-0",
        )}
      />
    </span>
  );
}
