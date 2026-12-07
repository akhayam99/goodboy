import {
  FAIL_CLOSED_PULL_REQUEST_FROM,
  parsePullRequestFrom,
  type PullRequestFrom,
} from '@goodboy/core/auto';
import { getWorkspaceValue, type Database } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';

type Params = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

export const readPullRequestFrom = ({ db, workspaceId }: Params): Promise<PullRequestFrom> =>
  getWorkspaceValue({ db, workspaceId, key: 'reach.pullRequest' })
    .then((raw) => parsePullRequestFrom({ raw }))
    .catch((): PullRequestFrom => FAIL_CLOSED_PULL_REQUEST_FROM);
