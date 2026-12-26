import type { DeletedBranch, IsoDateTime } from '@goodboy/types';
import { FIX_RUN_MOUNT, SESSION, SESSION_ID } from '../resolveSeed';

type Params = {
  readonly at: IsoDateTime;
};

export const STORY_DELETED_ID = 'demo-story-deleted-branch';

export const storyDeletedBranch = ({ at }: Params): DeletedBranch => ({
  id: STORY_DELETED_ID,
  workspaceId: SESSION.workspaceId,
  projectId: FIX_RUN_MOUNT.projectId,
  sessionId: SESSION_ID,
  repoRoot: FIX_RUN_MOUNT.repoRoot,
  branch: FIX_RUN_MOUNT.branch,
  sha: 'c7d20f4e915',
  keepRef: 'refs/goodboy/deleted/hl-fix-duplicate-credit/1',
  onOrigin: false,
  deletedAt: at,
  restoredAt: null,
});
