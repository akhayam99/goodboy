import { formatError } from '@goodboy/ui';
import { mountErrorCodeOf } from './mountErrorCodeOf';
import type { GetFn } from '../../../slice-types';
import type { ForkBranchOutcome, ForkBranchParams } from '../ports';

type Params = {
  readonly get: GetFn;
  readonly params: ForkBranchParams;
};

export const forkAutoBranch = async ({ get, params }: Params): Promise<ForkBranchOutcome> => {
  const { sessionId, projectId, branch } = params;
  try {
    const mount = await get().forkMount({
      sessionId,
      projectId,
      branch,
      requestId: `lead-branch:${projectId}:${branch}`,
      isReadyForAgent: true,
    });
    return { kind: 'forked', mountId: mount.id };
  } catch (error) {
    if (mountErrorCodeOf({ error }) === 'branch-taken') {
      return { kind: 'taken' };
    }
    return { kind: 'failed', error: formatError(error) };
  }
};
