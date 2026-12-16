import { readWorktreeStatus } from '../../../store/runtime/worktreeStatuses/cache';
import type { AppStore } from '../../../store/store';
import type { MountActionTarget } from '../../actions/types';
import { REMOTE_HOST_KINDS } from '../../worktree/remoteHostKinds';
import { mountOwnerOf } from './mountOwnerOf';
import { mountStatusKeyOf } from './mountStatusKeyOf';

type Params = {
  readonly state: AppStore;
  readonly mountId: string;
};

export const mountTargetOf = ({ state, mountId }: Params): MountActionTarget | null => {
  const owner = mountOwnerOf({ state, mountId });
  if (owner === null) {
    return null;
  }
  const statusKey = mountStatusKeyOf({ state, view: owner.view });
  return {
    kind: 'mount',
    sessionId: owner.sessionId,
    mountId: owner.view.id,
    status: statusKey === null ? null : readWorktreeStatus(statusKey.key),
    remoteKind: REMOTE_HOST_KINDS.get(owner.view.repoRoot) ?? null,
  };
};
