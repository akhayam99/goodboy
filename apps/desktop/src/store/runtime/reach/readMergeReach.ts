import {
  FAIL_CLOSED_MERGE_REACH,
  parseMergeReach,
  type MergeReachSetting,
} from '@goodboy/core/auto';
import { getWorkspaceValue, type Database } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

export const readMergeReach = ({ db, workspaceId }: Params): Promise<MergeReachSetting> =>
  getWorkspaceValue({ db, workspaceId, key: 'reach.merging' })
    .then((raw) => parseMergeReach({ raw }))
    .catch((): MergeReachSetting => FAIL_CLOSED_MERGE_REACH);
