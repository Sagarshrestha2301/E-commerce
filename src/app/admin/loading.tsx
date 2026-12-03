import { LoadingRegion, Skeleton } from "@/components/ui/Skeleton";

export default function AdminLoading() {
  return (
    <div>
      <LoadingRegion label="Loading the admin dashboard">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-6">
          <div>
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="mt-4 h-9 w-52" />
          </div>
          <div>
            <Skeleton className="ml-auto h-3 w-40" />
            <Skeleton className="ml-auto mt-2 h-2.5 w-56" />
          </div>
        </div>

        <div className="mt-8 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="border-t border-[var(--line-strong)] pt-3">
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="mt-3 h-7 w-28" />
              <Skeleton className="mt-3 h-2.5 w-40" />
            </div>
          ))}
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <div className="border-t border-[var(--line-strong)] pt-4">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="mt-2 h-2.5 w-64" />
            <Skeleton className="mt-4 h-52 w-full" />
          </div>
          <div className="border-t border-[var(--line-strong)] pt-4">
            <Skeleton className="h-5 w-32" />
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="mt-4 flex justify-between gap-6">
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-8" />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <Skeleton className="h-6 w-36" />
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="mt-4 grid grid-cols-4 gap-4">
                <Skeleton className="h-3 w-4/5" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-3/5" />
              </div>
            ))}
          </div>
          <div>
            <Skeleton className="h-6 w-28" />
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="mt-4 flex justify-between gap-6">
                <Skeleton className="h-3 w-3/5" />
                <Skeleton className="h-3 w-14" />
              </div>
            ))}
          </div>
        </div>
      </LoadingRegion>
    </div>
  );
}
