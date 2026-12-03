import { cn } from '../../lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />;
}

export function StatSkeleton() {
  return (
    <div className="surface-card p-5">
      <div className="flex items-center justify-between">
        <Skeleton className="h-8 w-8 rounded-xl" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
      <Skeleton className="mt-5 h-3 w-24" />
      <Skeleton className="mt-3 h-7 w-36" />
      <Skeleton className="mt-3 h-2.5 w-28" />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4" aria-label="Loading transactions" role="status">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4 px-2 py-2.5">
          <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 flex-1" />
          <Skeleton className="hidden h-3 w-28 sm:block" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function ChartSkeleton({ height = 280 }: { height?: number }) {
  return (
    <div className="flex items-end gap-3 px-2 pt-6" style={{ height }} aria-hidden>
      {[42, 64, 38, 80, 56, 72, 48, 88, 60].map((value, index) => (
        <div
          key={index}
          className="skeleton flex-1 rounded-t-lg"
          style={{ height: `${value}%` }}
        />
      ))}
    </div>
  );
}
