import type { IsoDateTime, OverrideSettings, Project } from '@goodboy/types';
import { FIX_RUN_MOUNT, SESSION } from '../resolveSeed';

type Params = {
  readonly at: IsoDateTime;
  readonly overrides: OverrideSettings;
};

export const storyReviewProject = ({ at, overrides }: Params): Project => ({
  id: FIX_RUN_MOUNT.projectId,
  workspaceId: SESSION.workspaceId,
  name: FIX_RUN_MOUNT.mountName,
  rootPath: FIX_RUN_MOUNT.repoRoot,
  kind: 'repo',
  baseBranch: 'main',
  overrides,
  createdAt: at,
  updatedAt: at,
});
