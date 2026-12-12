import { getTranslations } from "next-intl/server";

import { cn } from "@/lib/utils";

import { Container } from "./Container";

/**
 * Loading placeholders shown while a page's data arrives (loading.tsx). They
 * reuse the real layout's spacing and proportions, so the content replaces
 * them without anything jumping.
 */
export function Bone({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton", className)} />;
}

/** One fragrance card: 4:5 artwork, brand, name and a meta line. */
export function CardSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col">
      <Bone className="aspect-[4/5] w-full" />
      <div className="mt-3 flex flex-col gap-2">
        <Bone className="h-2.5 w-1/3" />
        <Bone className="h-4 w-4/5" />
        <Bone className="h-3 w-1/2" />
      </div>
    </div>
  );
}

/** `grid`: the column and gap classes of the real grid it stands in for. */
export function CardGridSkeleton({
  count = 10,
  grid = "grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-7",
}: {
  count?: number;
  grid?: string;
}) {
  return (
    <div className={cn("grid", grid)}>
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Announces the wait to screen readers; the bones themselves are hidden. */
export async function LoadingRegion({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const t = await getTranslations("Common");
  return (
    // At least a screen tall: the footer stays out of view until the content
    // (always longer) replaces the placeholder, so nothing visible jumps.
    <div role="status" aria-busy="true" className={cn("min-h-svh", className)}>
      <span className="sr-only">{t("loading")}</span>
      {children}
    </div>
  );
}

/** Page heading: eyebrow and a display title. */
export function HeadingSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Bone className="h-3 w-24" />
      <Bone className="h-10 w-2/3 max-w-md sm:h-14" />
    </div>
  );
}

/** A titled section with a row of cards (Discover, brand shelves). */
export function SectionSkeleton({ count = 5 }: { count?: number }) {
  return (
    <section className="border-b border-line">
      <Container className="py-10 sm:py-12">
        <div className="mb-6 border-b border-rule pb-4">
          <Bone className="h-7 w-56" />
        </div>
        <CardGridSkeleton count={count} />
      </Container>
    </section>
  );
}
