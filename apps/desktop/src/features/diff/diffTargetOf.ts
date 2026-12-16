import type { SessionId } from '@goodboy/types';
import { readWorktreeStatus, worktreeStatusKey } from '../../store/runtime/worktreeStatuses/cache';
import { selectDisplayedMount } from '../../store/slices/project-mounts/selectors';
import type { AppStore } from '../../store/store';
import type { DiffActionTarget } from '../actions/types';
import { REMOTE_HOST_KINDS } from '../worktree/remoteHostKinds';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export const diffTargetOf = ({ state, sessionId }: Params): DiffActionTarget | null => {
  const mount = selectDisplayedMount({ state, sessionId });
  if (mount === null) {
    return null;
  }
  return {
    kind: 'diff',
    sessionId,
    worktreePath: mount.worktreePath,
    status: readWorktreeStatus(
      worktreeStatusKey({
        worktreePath: mount.worktreePath,
        baseBranch: mount.baseBranch ?? undefined,
      }),
    ),
    remoteKind: REMOTE_HOST_KINDS.get(mount.repoRoot) ?? null,
    patch: '',
    rebaseConflicts: 0,
  };
};
