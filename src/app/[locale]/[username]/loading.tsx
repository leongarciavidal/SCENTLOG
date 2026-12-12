import { Container } from "@/components/ui/Container";
import { Bone, CardGridSkeleton, LoadingRegion } from "@/components/ui/Skeleton";

/** A profile section: the profile header (layout) stays; its content loads here. */
export default function Loading() {
  return (
    <LoadingRegion>
      <Container className="flex flex-col gap-8 py-4 sm:py-10">
        <Bone className="h-6 w-48" />
        <CardGridSkeleton count={8} grid="grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-4" />
      </Container>
    </LoadingRegion>
  );
}
