import type { FragranceCardData } from "@/features/fragrances/queries";
import { cn } from "@/lib/utils";

import { FragranceCard } from "./FragranceCard";

export function FragranceGrid({
  items,
  className,
  showReviews,
}: {
  items: FragranceCardData[];
  className?: string;
  showReviews?: boolean;
}) {
  return (
    <div
      className={cn("grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-5", className)}
    >
      {items.map((fragrance) => (
        <FragranceCard key={fragrance.id} fragrance={fragrance} showReviews={showReviews} />
      ))}
    </div>
  );
}
