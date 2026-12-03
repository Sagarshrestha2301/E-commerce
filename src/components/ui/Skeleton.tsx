import type { CSSProperties, ReactNode } from "react";

/**
 * A stable grey block that reserves the space real content will occupy.
 * Skeletons are aria-hidden: the live region around them announces the
 * loading state once, instead of reading placeholder boxes.
 */
export function Skeleton({
  className = "",
  style
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return <div aria-hidden="true" className={`skeleton ${className}`} style={style} />;
}

export function LoadingRegion({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[3/4] w-full" />
      <div className="mt-3 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="mt-2 h-2.5 w-1/3" />
        </div>
        <Skeleton className="h-3.5 w-16" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-5 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function TableSkeleton({
  rows = 8,
  columns = 6
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-[var(--line-strong)] px-4 py-3">
        <Skeleton className="h-2.5 w-32" />
      </div>
      {Array.from({ length: rows }).map((_, row) => (
        <div
          key={row}
          className="grid items-center gap-4 border-b border-[var(--line)] px-4 py-3.5 last:border-0"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((__, column) => (
            <Skeleton
              key={column}
              className={`h-3 ${column === 0 ? "w-4/5" : column === columns - 1 ? "w-1/2" : "w-2/3"}`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
