import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";

export default function CartLoading() {
  return (
    <div className="shell py-12 md:py-16">
      <LoadingRegion label="Loading your bag">
        <Skeleton className="h-10 w-56 max-w-full" />
        <Skeleton className="mt-3 h-3 w-80 max-w-full" />
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_22rem]">
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="card flex gap-4 p-4">
                <Skeleton className="h-28 w-24 shrink-0" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-3/5" />
                  <Skeleton className="mt-2 h-2.5 w-2/5" />
                  <Skeleton className="mt-6 h-8 w-28" />
                </div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
          <div className="card h-fit p-5">
            <Skeleton className="h-5 w-24" />
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="mt-4 flex justify-between gap-6">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-16" />
              </div>
            ))}
            <Skeleton className="mt-6 h-11 w-full" />
          </div>
        </div>
      </LoadingRegion>
    </div>
  );
}
