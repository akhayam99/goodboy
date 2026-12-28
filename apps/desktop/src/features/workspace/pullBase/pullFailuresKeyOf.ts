import type { WorkspaceId } from '@goodboy/types';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const pullFailuresKeyOf = ({ workspaceId }: Params): string => `repo-pull:${workspaceId}`;
