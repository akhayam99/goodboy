import type { WorkspaceId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const retryTaskFeed = ({ set }: SliceDeps) => {
  return ({ workspaceId }: Params): void =>
    set((current) => ({
      taskFeedRetries: {
        ...current.taskFeedRetries,
        [workspaceId]: (current.taskFeedRetries[workspaceId] ?? 0) + 1,
      },
    }));
};
