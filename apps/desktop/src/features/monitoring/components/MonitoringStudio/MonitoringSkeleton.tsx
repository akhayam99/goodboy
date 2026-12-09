import { Skeleton } from '@goodboy/ui';

const ROWS = [0, 1, 2, 3, 4];

export const MonitoringSkeleton = () => (
  <div role="status" aria-label="Reading this Mac" className="flex flex-col gap-tight px-2">
    <p className="text-meta text-faint-foreground">Reading this Mac.</p>
    {ROWS.map((row) => (
      <Skeleton key={row} className="h-8 w-full" />
    ))}
  </div>
);
