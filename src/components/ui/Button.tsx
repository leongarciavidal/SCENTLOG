import type { ComponentPropsWithoutRef } from "react";

import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md";

/**
 * primary   – the one main action of a view (gold)
 * secondary – every other action (elevated surface with a hairline border)
 * ghost     – low-emphasis actions inside dense UI
 */
const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-canvas hover:bg-accent-hover",
  secondary:
    "border border-line-strong bg-elevated text-fg hover:border-fg-faint hover:bg-line-strong/60",
  ghost: "text-fg-muted hover:bg-elevated hover:text-fg",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-secondary",
  md: "h-9 px-4 text-sm",
};

export function buttonClasses(variant: Variant = "primary", className?: string, size: Size = "md") {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm font-semibold whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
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
