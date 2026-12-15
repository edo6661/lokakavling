import { cn } from '../../utils/cn';

export const Skeleton = ({ className }: { className?: string }) => (
  <div
    aria-hidden="true"
    className={cn('animate-pulse rounded-lg bg-[#EFECE5]', className)}
  />
);

export const CardSkeleton = ({ className }: { className?: string }) => (
  <div
    aria-hidden="true"
    className={cn(
      'rounded-[14px] border border-[#E2DDD3] bg-white p-5 space-y-3',
      className
    )}
  >
    <div className="flex items-center justify-between">
      <Skeleton className="h-3.5 w-28" />
      <Skeleton className="h-8 w-8 rounded-lg" />
    </div>
    <Skeleton className="h-7 w-36" />
    <Skeleton className="h-3 w-24" />
  </div>
);

export const TableSkeleton = ({
  rows = 5,
  cols = 5,
  className,
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) => (
  <div
    aria-hidden="true"
    className={cn('w-full divide-y divide-[#EFECE5]', className)}
  >
    {Array.from({ length: rows }).map((_, rowIdx) => (
      <div
        key={rowIdx}
        className="grid gap-4 px-5 py-4"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols }).map((__, colIdx) => (
          <Skeleton
            key={colIdx}
            className={cn('h-4', colIdx === 0 ? 'w-3/4' : 'w-full')}
          />
        ))}
      </div>
    ))}
  </div>
);

export const DashboardSkeleton = () => (
  <div aria-hidden="true" className="space-y-6">
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <Skeleton className="h-10 w-44 rounded-[10px]" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 rounded-[14px] border border-[#E2DDD3] bg-white p-6 space-y-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
      <div className="rounded-[14px] border border-[#E2DDD3] bg-white p-6 space-y-4">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  </div>
);
