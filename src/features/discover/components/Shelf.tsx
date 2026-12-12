import { FragranceCard } from "@/components/fragrance/FragranceCard";
import type { FragranceCardData } from "@/features/fragrances/queries";
import { cn } from "@/lib/utils";

export type ShelfItem = { fragrance: FragranceCardData; meta?: React.ReactNode };

/**
 * A row of fragrances. On phones it scrolls sideways (snapping card by card,
 * the next card peeking in) instead of stacking into a long column; from lg up
 * it is a five-column row. `lead` makes the first card twice as wide on
 * desktop: a cover image for the section.
 */
export function Shelf({
  items,
  lead = false,
  label,
}: {
  items: ShelfItem[];
  lead?: boolean;
  /** Accessible name of the row (the section title). */
  label: string;
}) {
  return (
    <ul
      aria-label={label}
      className={cn(
        "-mx-4 flex snap-x snap-mandatory scroll-px-4 [scrollbar-width:none] gap-x-5 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:px-6",
        "lg:mx-0 lg:grid lg:snap-none lg:overflow-visible lg:px-0 lg:pb-0",
        lead ? "lg:grid-cols-6 lg:gap-x-7" : "lg:grid-cols-5 lg:gap-x-7",
      )}
    >
      {items.map((item, index) => (
        <li
          key={item.fragrance.id}
          className={cn(
            "w-[42%] shrink-0 snap-start sm:w-[30%] lg:w-auto",
            lead && index === 0 && "lg:col-span-2 lg:row-span-1",
            lead && index > 4 && "lg:hidden",
            !lead && index > 4 && "lg:hidden",
          )}
        >
          <FragranceCard
            fragrance={item.fragrance}
            size={lead && index === 0 ? "large" : "default"}
            meta={item.meta}
          />
        </li>
      ))}
    </ul>
  );
}
