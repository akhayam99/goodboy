import {
  deleteWorktreeLedgerEntries,
  listWorktreeLedger,
  updateSessionMountLifecycle,
} from '@goodboy/db';
import { isoNow } from '@goodboy/types/helpers';
import { formatError } from '@goodboy/ui';
import { tauriDatabase } from '../../../shared/lib/db';
import { forgetAwayWorktree } from '../../../features/worktree/forgetAwayWorktree';
import { withMountsReserved } from '../../runtime/auto/mountGuard/withMountsReserved';
import { READ_FAILED } from '../notifications/errorRecovery';
import { withRepositoryAndMountLock } from '../project-mounts/mountLocks';
import { applyMountViews, loadMountViews } from '../project-mounts/mountViews';
import { announceWorktreesChanged } from './announceWorktreesChanged';
import { leadHoldBlockOf } from './leadHoldBlockOf';
import { storageFolderBlockOf } from './storageFolderBlockOf';
import type { GetFn, SetFn, StorageFolder, StorageRemoval } from './types';

const SESSION_CHANGED = 'its session changed in the meantime. Try again';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type FolderParams = Params & {
  readonly folder: StorageFolder;
};

type ForgetParams = {
  readonly path: string;
};

const clearMount = async ({ set, get, folder }: FolderParams): Promise<boolean> => {
  const { sessionId, mountId, revision } = folder;
  if (folder.origin === 'ledger' || sessionId === null || mountId === null || revision === null) {
    return true;
  }
  const isCleared = await updateSessionMountLifecycle({
    db: tauriDatabase,
    sessionId,
    mountId,
    worktreePath: null,
    isAttached: false,
    diskState: 'missing',
    expectedRevision: revision,
    updatedAt: isoNow(),
  });
  if (isCleared && folder.origin === 'in-use') {
    applyMountViews({ set, sessionId, views: await loadMountViews({ get, sessionId }) });
  }
  return isCleared;
};

const clearLedger = async ({ folder }: Pick<FolderParams, 'folder'>): Promise<void> => {
  const entries = await listWorktreeLedger({ db: tauriDatabase });
  await deleteWorktreeLedgerEntries({
    db: tauriDatabase,
    ids: entries.filter((entry) => entry.worktreePath === folder.path).map((entry) => entry.id),
  });
};

const forget = async ({ set, get, folder }: FolderParams): Promise<StorageRemoval> => {
  const { path, sessionId, mountId } = folder;
  const blocked =
    (await leadHoldBlockOf({ sessionId, mountId, isByHand: true })) ??
    (await storageFolderBlockOf({ get, path, mountId }));
  if (blocked !== null) {
    return { kind: 'kept', path, reasons: [], message: blocked };
  }
  return withRepositoryAndMountLock({
    repoRoot: folder.repoRoot,
    mountKey: `${sessionId}:${mountId}`,
    run: async () => {
      const result = await forgetAwayWorktree({ repoPath: folder.repoRoot, path });
      if (result.kind === 'kept') {
        return { kind: 'kept', path, reasons: result.reasons, message: null };
      }
      if (!(await clearMount({ set, get, folder }))) {
        return { kind: 'kept', path, reasons: [], message: SESSION_CHANGED };
      }
      await clearLedger({ folder });
      return { kind: 'removed', path, sizeBytes: 0, restore: null };
    },
  });
};

export const forgetAwayFolder = ({ set, get }: Params) => {
  return async ({ path }: ForgetParams): Promise<StorageRemoval> => {
    const folder = get().storageFolders.find((candidate) => candidate.path === path);
    if (folder === undefined) {
      return { kind: 'removed', path, sizeBytes: 0, restore: null };
    }
    const outcome = await withMountsReserved({
      mountIds: folder.mountId === null ? [] : [folder.mountId],
      run: () => forget({ set, get, folder }),
    }).catch((error: unknown): StorageRemoval => ({
      kind: 'failed',
      path,
      message: formatError(error),
    }));
    if (outcome.kind === 'removed') {
      set((state) => ({
        storageFolders: state.storageFolders.filter((candidate) => candidate.path !== path),
      }));
      await announceWorktreesChanged({ get, repoRoots: [folder.repoRoot] });
    }
    await get()
      .loadStorage()
      .catch((error: unknown) =>
        get().reportError({
          recovery: READ_FAILED,
          title: "Couldn't refresh the storage list",
          error,
          severity: 'warning',
        }),
      );
    return outcome;
  };
};
