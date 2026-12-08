import { cn } from "@/lib/utils";

import { LAYER_TONES } from "../schemas";

export type CompositionPart = { key: string; label: string; percentage: number };

/**
 * A stacked bar showing how much each fragrance weighs in the mix, with an
 * optional legend. Works in server and client components (no hooks).
 */
export function CompositionBar({
  parts,
  label,
  legend = false,
  size = "md",
  className,
}: {
  parts: CompositionPart[];
  /** Accessible name for the whole bar. */
  label: string;
  legend?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <figure className={cn("flex flex-col gap-3", className)}>
      <div
        role="img"
        aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.percentage} %`).join(", ")}`}
        className={cn(
          "flex w-full gap-0.5 overflow-hidden rounded-full bg-elevated",
          size === "sm" ? "h-1.5" : size === "lg" ? "h-4" : "h-2.5",
        )}
      >
        {parts.map((part, i) => (
          <span
            key={part.key}
            className="h-full transition-[width] duration-300 ease-out first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${part.percentage}%`,
              backgroundColor: LAYER_TONES[i % LAYER_TONES.length],
            }}
          />
        ))}
      </div>
      {legend ? (
        <figcaption>
          <ul className="flex flex-col gap-2">
            {parts.map((part, i) => (
              <li key={part.key} className="flex items-baseline gap-3 text-sm">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 translate-y-[1px] rounded-full"
                  style={{ backgroundColor: LAYER_TONES[i % LAYER_TONES.length] }}
                />
                <span className="min-w-0 flex-1 truncate text-fg">{part.label}</span>
                <span className="font-mono text-xs text-fg-muted tabular-nums">
                  {part.percentage} %
                </span>
              </li>
            ))}
          </ul>
        </figcaption>
      ) : null}
    </figure>
  );
}
