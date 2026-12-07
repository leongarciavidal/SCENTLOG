import { cn } from "@/lib/utils";

/**
 * Read-only star rating (0–5, half-star precision).
 * A filled row (CSS-masked, see .star-row in globals.css) is clipped over an
 * empty row so half stars render exactly; two elements instead of ten SVGs.
 */
export function RatingStars({
  rating,
  label,
  className,
}: {
  rating: number;
  label: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(5, Math.round(rating * 2) / 2));
  // Each star is 14px wide with a 3px gap: compute the visible width precisely.
  const width = clamped * 14 + Math.max(0, Math.ceil(clamped) - 1) * 3;

  return (
    <span role="img" aria-label={label} className={cn("relative inline-flex", className)}>
      <span aria-hidden="true" className="star-row text-line-strong/60" />
      <span
        aria-hidden="true"
        className="star-row absolute inset-y-0 left-0 text-accent"
        style={{ width }}
      />
    </span>
  );
}
