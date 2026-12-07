import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md";

/**
 * primary   – the one main action of a view (solid ink, oxblood on hover)
 * secondary – every other action (ink outline that fills on hover)
 * ghost     – low-emphasis actions inside dense UI
 */
const VARIANTS: Record<Variant, string> = {
  primary: "bg-fg text-canvas hover:bg-accent",
  secondary: "border border-fg text-fg hover:bg-fg hover:text-canvas",
  ghost: "text-fg-muted hover:bg-elevated hover:text-fg",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3.5 text-[0.8125rem]",
  md: "h-10 px-5 text-sm",
};

export function buttonClasses(variant: Variant = "primary", className?: string, size: Size = "md") {
  return cn(
    "font-condensed inline-flex shrink-0 items-center justify-center gap-2 font-semibold tracking-[0.08em] whitespace-nowrap uppercase transition-colors duration-200 disabled:pointer-events-none disabled:opacity-50",
    SIZES[size],
    VARIANTS[variant],
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ComponentPropsWithoutRef<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClasses(variant, className, size)} {...props} />;
}
