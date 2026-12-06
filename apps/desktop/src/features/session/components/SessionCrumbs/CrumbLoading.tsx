import { Skeleton } from '@goodboy/ui';

export const CrumbLoading = () => (
  <span data-crumb-loading="" role="status" aria-label="Loading" className="flex items-center">
    <Skeleton className="h-3 w-24 rounded-sm" />
  </span>
);
