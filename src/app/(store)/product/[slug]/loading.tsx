import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";

export default function ProductLoading() {
  return (
    <div className="shell pb-24 pt-8 md:pt-10">
      <LoadingRegion label="Loading this piece">
        <Skeleton className="h-2.5 w-52" />
        <div className="mt-8 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <Skeleton className="aspect-[3/4] w-full" />
            <div className="mt-3 grid grid-cols-4 gap-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="aspect-[3/4] w-full" />
              ))}
            </div>
          </div>
          <div>
            <Skeleton className="h-2.5 w-24" />
            <Skeleton className="mt-5 h-10 w-11/12" />
            <Skeleton className="mt-3 h-10 w-2/3" />
            <Skeleton className="mt-5 h-4 w-32" />
            <Skeleton className="mt-6 h-3 w-full" />
            <Skeleton className="mt-2 h-3 w-5/6" />
            <div className="mt-8">
              <Skeleton className="h-2.5 w-16" />
              <div className="mt-3 flex gap-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <Skeleton key={index} className="h-10 w-12" />
                ))}
              </div>
              <Skeleton className="mt-6 h-11 w-full" />
              <Skeleton className="mt-4 h-10 w-full" />
            </div>
            <div className="mt-8 grid grid-cols-3 gap-3 border-y border-[var(--line)] py-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="mx-auto h-3 w-4/5" />
              ))}
            </div>
          </div>
        </div>
      </LoadingRegion>
    </div>
  );
}
