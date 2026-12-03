import { LoadingRegion, ProductGridSkeleton, Skeleton } from "@/components/ui/Skeleton";

export default function ShopLoading() {
  return (
    <div className="shell pb-20 pt-8 md:pt-10">
      <LoadingRegion label="Loading the shop">
        <Skeleton className="h-2.5 w-20" />
        <Skeleton className="mt-4 h-9 w-64 max-w-full" />
        <Skeleton className="mt-3 h-3 w-96 max-w-full" />
        <div className="mt-8 flex flex-wrap gap-2 border-y border-[var(--line)] py-4">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-8 w-24" />
          ))}
        </div>
        <div className="mt-8">
          <ProductGridSkeleton count={8} />
        </div>
      </LoadingRegion>
    </div>
  );
}
