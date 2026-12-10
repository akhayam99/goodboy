import type { ProjectId } from '@goodboy/types';

type Params = {
  readonly projectId: ProjectId;
  readonly branch: string;
};

export const branchSelectKey = ({ projectId, branch }: Params): string => `${projectId}:${branch}`;
