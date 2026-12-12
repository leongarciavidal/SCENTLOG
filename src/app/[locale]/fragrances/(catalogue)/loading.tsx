import { Container } from "@/components/ui/Container";
import { Bone, CardGridSkeleton, HeadingSkeleton, LoadingRegion } from "@/components/ui/Skeleton";

/** Catalogue: heading, the filter bar and the first page of cards. */
export default function Loading() {
  return (
    <LoadingRegion>
      <Container className="py-10 sm:py-12">
        <div className="mb-8">
          <HeadingSkeleton />
        </div>
        <div className="mb-12 flex flex-wrap gap-3">
          <Bone className="h-10 w-full sm:w-72" />
          <Bone className="h-10 w-28" />
          <Bone className="h-10 w-28" />
          <Bone className="h-10 w-28" />
        </div>
        <CardGridSkeleton count={15} />
      </Container>
    </LoadingRegion>
  );
}
