import { Container } from "@/components/ui/Container";
import { HeadingSkeleton, LoadingRegion, SectionSkeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <LoadingRegion>
      <section className="border-b border-line">
        <Container className="py-10 sm:py-12">
          <HeadingSkeleton />
        </Container>
      </section>
      <SectionSkeleton />
      <SectionSkeleton />
    </LoadingRegion>
  );
}
