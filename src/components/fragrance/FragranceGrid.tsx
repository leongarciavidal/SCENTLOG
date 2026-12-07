import type { FragranceCardData } from "@/features/fragrances/queries";
import { cn } from "@/lib/utils";

import { FragranceCard } from "./FragranceCard";

export function FragranceGrid({
  items,
  className,
  showReviews,
  morph = true,
}: {
  items: FragranceCardData[];
  className?: string;
  showReviews?: boolean;
  /** See FragranceCard. Turn off when the same fragrance can repeat on the page. */
  morph?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-7",
        className,
      )}
    >
      {items.map((fragrance) => (
        <FragranceCard
          key={fragrance.id}
          fragrance={fragrance}
          showReviews={showReviews}
          morph={morph}
        />
      ))}
    </div>
  );
}
