import { updateSessionMountLifecycle } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { nowIso } from '../project-mounts/nowIso';
import type { StorageRestoreTarget } from './types';

type Params = {
  readonly target: StorageRestoreTarget;
};

export const reattachRestoredMount = async ({ target }: Params): Promise<string | null> => {
  const { sessionId, mountId, revision } = target;
  if (target.origin === 'ledger' || sessionId === null || mountId === null || revision === null) {
    return null;
  }
  const isWritten = await updateSessionMountLifecycle({
    db: tauriDatabase,
    sessionId,
    mountId,
    worktreePath: target.path,
    isAttached: true,
    diskState: 'present',
    expectedRevision: revision,
    updatedAt: nowIso({}),
  });
  return isWritten ? null : 'the folder is back, but its session changed in the meantime';
};
