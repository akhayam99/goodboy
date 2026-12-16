import type { GitlabIntegrationBinding } from '@goodboy/types';
import { readWorktreeStatusNow } from '../../../store/runtime/worktreeStatuses/cache';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';
import type { MountActionTarget } from '../../actions/types';
import { resolveRemoteHostKind } from '../../worktree/resolveRemoteHostKind';
import { mountOwnerOf } from './mountOwnerOf';
import { mountStatusKeyOf } from './mountStatusKeyOf';

type Params = {
  readonly state: AppStore;
  readonly mountId: string;
};

export const freshMountTargetOf = async ({
  state,
  mountId,
}: Params): Promise<MountActionTarget | null> => {
  const owner = mountOwnerOf({ state, mountId });
  if (owner === null) {
    return null;
  }
  const statusKey = mountStatusKeyOf({ state, view: owner.view });
  const status =
    statusKey === null
      ? null
      : await readWorktreeStatusNow({
          worktreePath: statusKey.worktreePath,
          baseBranch: statusKey.baseBranch,
        });
  const workspaceId = sessionById(state.sessions, owner.sessionId)?.workspaceId ?? null;
  const gitlabHosts = (workspaceId === null ? [] : (state.workspaceIntegrations[workspaceId] ?? []))
    .filter((binding): binding is GitlabIntegrationBinding => binding.provider === 'gitlab')
    .map((binding) => binding.config.host);
  const remoteKind =
    owner.view.repoRoot === ''
      ? null
      : await resolveRemoteHostKind({ rootPath: owner.view.repoRoot, gitlabHosts });
  return {
    kind: 'mount',
    sessionId: owner.sessionId,
    mountId: owner.view.id,
    status,
    remoteKind,
  };
};
