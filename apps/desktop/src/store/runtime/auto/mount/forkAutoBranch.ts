import { formatError } from '@goodboy/ui';
import type { GetFn } from '../../../slice-types';
import type { ForkBranchOutcome, ForkBranchParams } from '../ports';
import { existingBranchOf } from './existingBranchOf';
import { foldersNamedOf } from './foldersNamedOf';
import { isFolderOnBranch } from './isFolderOnBranch';
import { mountErrorCodeOf } from './mountErrorCodeOf';

type Params = {
  readonly get: GetFn;
  readonly params: ForkBranchParams;
};

export const forkAutoBranch = async ({ get, params }: Params): Promise<ForkBranchOutcome> => {
  const { sessionId, projectId, branch, isNameExact = false } = params;
  try {
    const views = await get().loadSessionMounts({ sessionId });
    const named = foldersNamedOf({ views, projectId, branch, isNameExact });
    for (const here of named) {
      if (!(await isFolderOnBranch({ folder: here }))) {
        continue;
      }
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
      ...(named.length === 0 && { requestId: `lead-branch:${projectId}:${branch}` }),
      isReadyForAgent: true,
      isNameExact: isNameExact || existing !== null,
      ...(existing !== null && { adoptExistingBranch: true }),
    });
    return {
      kind: 'forked',
      mountId: mount.id,
      branch: mount.branch,
      isExisting: existing !== null || mount.branchOrigin === 'adopted',
    };
  } catch (error) {
    if (mountErrorCodeOf({ error }) === 'branch-taken') {
      return { kind: 'held', error: formatError(error) };
    }
    return { kind: 'failed', error: formatError(error) };
  }
};
