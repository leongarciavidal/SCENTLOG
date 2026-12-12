import { Container } from "@/components/ui/Container";
import { Bone, LoadingRegion, SectionSkeleton } from "@/components/ui/Skeleton";

/** A house: its name or logo, a few facts, then its fragrances. */
export default function Loading() {
  return (
    <LoadingRegion>
      <section className="border-b border-line">
        <Container className="flex flex-col gap-5 py-10 sm:py-12">
          <Bone className="h-3 w-24" />
          <Bone className="h-18 w-64 sm:h-24 sm:w-80" />
          <Bone className="h-4 w-full max-w-xl" />
        </Container>
      </section>
      <SectionSkeleton />
    </LoadingRegion>
  );
}
