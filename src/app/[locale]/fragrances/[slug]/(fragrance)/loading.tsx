import { Container } from "@/components/ui/Container";
import { Bone, CardGridSkeleton, LoadingRegion } from "@/components/ui/Skeleton";

/** Fragrance page: artwork on the left, title, rating and pyramid on the right. */
export default function Loading() {
  return (
    <LoadingRegion>
      <section className="border-b border-line">
        <Container className="grid gap-10 py-8 sm:py-12 lg:grid-cols-12 lg:gap-16">
          <div className="mx-auto w-full max-w-[18rem] sm:max-w-sm lg:col-span-5 lg:max-w-none">
            <Bone className="aspect-[4/5] w-full" />
          </div>
          <div className="flex flex-col gap-5 lg:col-span-7">
            <Bone className="h-3 w-28" />
            <Bone className="h-12 w-4/5 sm:h-16" />
            <Bone className="h-4 w-40" />
            <Bone className="mt-2 h-5 w-52" />
            <div className="mt-4 flex flex-col gap-2.5">
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-11/12" />
              <Bone className="h-4 w-3/4" />
            </div>
            <div className="mt-6 grid grid-cols-3 gap-4">
              <Bone className="h-24" />
              <Bone className="h-24" />
              <Bone className="h-24" />
            </div>
          </div>
        </Container>
      </section>
      <Container className="py-12">
        <Bone className="mb-8 h-6 w-48" />
        <CardGridSkeleton count={4} grid="grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-4 lg:gap-x-7" />
      </Container>
    </LoadingRegion>
  );
}
