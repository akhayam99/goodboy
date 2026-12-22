import type { MountId, ProjectId, SessionId, WorktreeStatus } from '@goodboy/types';
import {
  isWorktreeStatusSettled,
  worktreeStatusKey,
} from '../../../store/runtime/worktreeStatuses/cache';
import { resolveMountBaseBranch } from '../../../store/slices/project-mounts/selectors';
import type { AppStore } from '../../../store/store';
import type { FactRead } from '../../../shared/lib/factRead';
import { mountReadOf } from '../../../shared/lib/mountReadOf';
import { mountRemoteReadOf } from '../../../shared/lib/mountRemoteReadOf';
import type { RemoteHostKind } from '../../../shared/utils/remoteHost';

type MountView = {
  readonly projectId: ProjectId;
  readonly worktreePath: string | null;
  readonly isAttached: boolean;
  readonly baseBranch: string | null;
};

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly view: MountView;
  readonly isRepo: boolean;
  readonly status: WorktreeStatus | null;
  readonly remoteKind: RemoteHostKind | null;
};

export const mountFactsReadOf = ({
  state,
  sessionId,
  mountId,
  view,
  isRepo,
  status,
  remoteKind,
}: Params): FactRead => {
  const path = view.worktreePath;
  if (!isRepo || !view.isAttached || path === null || path === '') {
    return 'read';
  }
  const baseBranch = resolveMountBaseBranch({ mount: view, projects: state.projects });
  const push: FactRead =
    status !== null
      ? 'read'
      : isWorktreeStatusSettled(
            worktreeStatusKey(
              baseBranch === null ? { worktreePath: path } : { worktreePath: path, baseBranch },
            ),
          )
        ? 'failed'
        : 'reading';
  const remote = remoteKind === null ? 'read' : mountRemoteReadOf({ state, sessionId, mountId });
  return mountReadOf({ push, remote });
};
