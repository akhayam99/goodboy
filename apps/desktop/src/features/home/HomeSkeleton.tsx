import { Skeleton } from '@goodboy/ui';

export const HomeSkeleton = () => (
  <div
    role="status"
    aria-label="Reading what waits for you"
    className="flex min-h-52 min-w-0 flex-col gap-default rounded-frame bg-subtle p-section"
  >
    <Skeleton className="h-3 w-1/4 rounded-sm" />
    <Skeleton className="h-5 w-1/2 rounded-sm" />
    <Skeleton className="h-8 w-2/3 rounded-md" />
    <Skeleton className="h-8 w-2/3 rounded-md" />
  </div>
);
