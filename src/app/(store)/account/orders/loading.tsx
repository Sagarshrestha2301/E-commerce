import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";

export default function OrdersLoading() {
  return (
    <div>
      <LoadingRegion label="Loading your orders">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="mt-3 h-3 w-72 max-w-full" />
        <div className="mt-8 space-y-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="mt-2 h-2.5 w-28" />
                </div>
                <div className="text-right">
                  <Skeleton className="ml-auto h-5 w-20" />
                  <Skeleton className="ml-auto mt-2 h-3 w-24" />
                </div>
              </div>
              <Skeleton className="mt-4 h-2.5 w-2/3" />
              <div className="mt-4 flex gap-2">
                <Skeleton className="h-8 w-28" />
                <Skeleton className="h-8 w-20" />
              </div>
            </div>
          ))}
        </div>
      </LoadingRegion>
    </div>
  );
}
