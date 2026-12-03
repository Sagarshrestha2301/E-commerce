import { LoadingRegion, Skeleton, TableSkeleton } from "@/components/ui/Skeleton";

export default function AdminOrdersLoading() {
  return (
    <div>
      <LoadingRegion label="Loading orders">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="mt-4 h-9 w-40" />
            <Skeleton className="mt-3 h-2.5 w-56" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-10 w-48" />
            <Skeleton className="h-10 w-20" />
          </div>
        </div>
        <div className="mt-6">
          <TableSkeleton rows={9} columns={7} />
        </div>
      </LoadingRegion>
    </div>
  );
}
