import { Skeleton } from '@goodboy/ui';

export const MergeBoxSkeleton = () => (
  <>
    <span className="sr-only">Reading what is left to do</span>
    <div className="flex min-h-10 min-w-0 items-center gap-tight px-3">
      <Skeleton className="size-4 shrink-0 rounded-full" />
      <span className="flex min-w-0 flex-1 flex-col gap-tight">
        <Skeleton className="h-3 w-40 rounded-sm" />
        <Skeleton className="h-3 w-64 rounded-sm" />
      </span>
    </div>
    <div className="flex min-h-9 min-w-0 items-center gap-tight px-3">
      <Skeleton className="size-4 shrink-0 rounded-full" />
      <Skeleton className="h-3 w-1/2 rounded-sm" />
    </div>
  </>
);
