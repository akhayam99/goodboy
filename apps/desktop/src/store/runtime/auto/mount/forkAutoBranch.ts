import { formatError } from '@goodboy/ui';
import type { GetFn } from '../../../slice-types';
import type { ForkBranchOutcome, ForkBranchParams } from '../ports';
import { existingBranchOf } from './existingBranchOf';
import { isOnNamedBranch } from './isOnNamedBranch';
import { mountErrorCodeOf } from './mountErrorCodeOf';

type Params = {
  readonly get: GetFn;
  readonly params: ForkBranchParams;
};

export const forkAutoBranch = async ({ get, params }: Params): Promise<ForkBranchOutcome> => {
  const { sessionId, projectId, branch, isNameExact = false } = params;
  try {
    const views = await get().loadSessionMounts({ sessionId });
    const here = views.find(
      (view) =>
        view.projectId === projectId && isOnNamedBranch({ current: view.branch, named: branch }),
    );
    if (here !== undefined) {
      const mount = here.isAttached
        ? here
        : await get().attachMount({ sessionId, mountId: here.id });
      return { kind: 'forked', mountId: mount.id, branch: mount.branch, isExisting: true };
    }
    const existing = await existingBranchOf({ get, sessionId, projectId, branch });
    const mount = await get().forkMount({
      sessionId,
      projectId,
      branch: existing ?? branch,
      requestId: `lead-branch:${projectId}:${branch}`,
      isReadyForAgent: true,
      isNameExact: isNameExact || existing !== null,
      ...(existing !== null && { adoptExistingBranch: true }),
    });
    return {
      kind: 'forked',
      mountId: mount.id,
      branch: mount.branch,
      isExisting: existing !== null,
    };
  } catch (error) {
    if (mountErrorCodeOf({ error }) === 'branch-taken') {
      return { kind: 'held', error: formatError(error) };
    }
    return { kind: 'failed', error: formatError(error) };
  }
};
