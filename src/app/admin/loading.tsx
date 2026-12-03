import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";

export default function AdminLoading() {
  return (
    <div>
      <LoadingRegion label="Loading the admin dashboard">
        <Skeleton className="h-2.5 w-20" />
        <Skeleton className="mt-4 h-9 w-64 max-w-full" />
        <Skeleton className="mt-3 h-3 w-80 max-w-full" />
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card p-5">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="mt-4 h-7 w-28" />
            </div>
          ))}
        </div>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="card p-5">
              <Skeleton className="h-5 w-36" />
              {Array.from({ length: 5 }).map((__, row) => (
                <div key={row} className="mt-4 flex justify-between gap-6">
                  <Skeleton className="h-3 w-2/5" />
                  <Skeleton className="h-3 w-16" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </LoadingRegion>
    </div>
  );
}
