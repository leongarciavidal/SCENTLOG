"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

import type { BrandLogo as BrandLogoData } from "../logo";

type Props = {
  logo: BrandLogoData;
  /** Height and max width of the logo box (the width follows the logo's own ratio). */
  className?: string;
  /**
   * Size each logo by its proportions instead of by height alone, so a long
   * wordmark and a square emblem look equally present (see opticalWidth).
   * The box keeps the height given by className; the logo is centred in it.
   */
  optical?: boolean;
  /** Called once when there is no logo to show (both versions failed). */
  onMissing?: () => void;
};

/**
 * Optical sizing: every logo covers roughly the same AREA, so its height
 * shrinks as it gets wider (h = sqrt(area / ratio)). Clamped so a square
 * emblem never outgrows the box and a very long wordmark stays legible.
 * Values in px at desktop size; the CSS variable --logo-scale shrinks them on
 * small screens, and max-width: 100% keeps any logo inside its column.
 */
const OPTICAL_AREA = 56 * 56 * 6; // a 6:1 wordmark ends up 56px tall
const OPTICAL_MAX_HEIGHT = 104;
const OPTICAL_MAX_WIDTH = 440;

export function opticalWidth(ratio: number): number {
  const height = Math.min(Math.sqrt(OPTICAL_AREA / ratio), OPTICAL_MAX_HEIGHT);
  return Math.round(Math.min(height * ratio, OPTICAL_MAX_WIDTH));
}

/**
 * The provider is asked for a 128px-tall logo. A file much smaller than that
 * is a favicon-sized thumbnail (often with its own box behind it): blown up to
 * header size it looks broken, so it counts as "no logo".
 */
const MIN_LOGO_PX = 64;

function isUsable(img: HTMLImageElement): boolean {
  return Math.max(img.naturalWidth, img.naturalHeight) >= MIN_LOGO_PX;
}

function ratioOf(img: HTMLImageElement): number | null {
  return img.naturalWidth > 0 && img.naturalHeight > 0
    ? img.naturalWidth / img.naturalHeight
    : null;
}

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
export function BrandLogo({ logo, className, optical = false, onMissing }: Props) {
  const [missing, setMissing] = useState(false);
  const [ratio, setRatio] = useState<{ light: number | null; dark: number | null }>({
    light: null,
    dark: null,
  });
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

  const onLoad = useCallback(
    (img: HTMLImageElement, which: "light" | "dark") => {
      if (!isUsable(img)) {
        if (which === "light") onLightError();
        else onDarkError();
        return;
      }
      setLoaded((state) => ({ ...state, [which]: true }));
      setRatio((state) => ({ ...state, [which]: ratioOf(img) }));
    },
    [onLightError, onDarkError],
  );

  // An image can finish (or fail) before React attaches its handlers.
  useEffect(() => {
    const check = (img: HTMLImageElement | null, which: "light" | "dark") => {
      if (!img || !img.complete || !img.currentSrc) return;
      if (img.naturalWidth > 0) onLoad(img, which);
      else if (which === "light") onLightError();
      else onDarkError();
    };
    check(lightRef.current, "light");
    check(darkRef.current, "dark");
  }, [onLightError, onDarkError, onLoad]);

  useEffect(() => {
    if (missing) onMissing?.();
  }, [missing, onMissing]);

  if (missing) return null;

  const image = optical
    ? "block h-auto max-h-full max-w-full object-contain transition-opacity duration-500"
    : "block h-full w-auto max-w-full object-contain transition-opacity duration-500";
  // Until its proportions are known a logo stays invisible, so it never jumps.
  const sized = (which: "light" | "dark") => {
    const value = ratio[which];
    return optical && value
      ? { width: `calc(${opticalWidth(value)}px * var(--logo-scale, 1))` }
      : undefined;
  };
  return (
    <span
      // The brand's name is always in the text next to it (visible or for
      // screen readers): the logo itself is decorative.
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
        onLoad={(event) => onLoad(event.currentTarget, "light")}
        onError={onLightError}
        style={sized("light")}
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
        onLoad={(event) => onLoad(event.currentTarget, "dark")}
        onError={onDarkError}
        style={sized("dark")}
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
