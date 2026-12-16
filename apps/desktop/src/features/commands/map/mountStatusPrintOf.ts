import type { WorktreeStatus } from '@goodboy/types';

type Params = {
  readonly status: WorktreeStatus | null;
};

export const mountStatusPrintOf = ({ status }: Params): string =>
  status === null
    ? 'unread'
    : JSON.stringify([
        status.branch,
        status.head,
        status.upstream,
        status.upstreamDistance,
        status.mainDistance,
        status.workingTree,
        status.inProgress,
      ]);
