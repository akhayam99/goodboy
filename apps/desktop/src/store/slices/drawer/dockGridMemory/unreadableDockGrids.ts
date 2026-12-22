import type { WorkspaceId } from '@goodboy/types';

const told = new Set<WorkspaceId>();

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const unreadableDockGrids = {
  takeNotice: ({ workspaceId }: Params): boolean => {
    if (told.has(workspaceId)) {
      return false;
    }
    told.add(workspaceId);
    return true;
  },
};
