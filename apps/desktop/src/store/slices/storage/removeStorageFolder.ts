import { deleteWorktreeLedgerEntries, updateSessionMountLifecycle } from '@goodboy/db';
import type { WorktreeRemovalMode } from '@goodboy/types';
import { isoNow } from '@goodboy/types/helpers';
import { formatError } from '@goodboy/ui';
import { tauriDatabase } from '../../../shared/lib/db';
import { removeWorktreeFolder } from '../../../features/worktree/worktree';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { withMountsReserved } from '../../runtime/auto/mountGuard/withMountsReserved';
import { runMountRemoval } from '../project-mounts/runMountRemoval';
import { leadHoldBlockOf } from './leadHoldBlockOf';
import { storageFolderBlockOf } from './storageFolderBlockOf';
import type { GetFn, StorageFolder, StorageRemoval, StorageRestoreTarget } from './types';

type FolderRemovalParams = {
  readonly get: GetFn;
  readonly folder: StorageFolder;
  readonly mode: WorktreeRemovalMode;
};

type RestoreTargetParams = {
  readonly folder: StorageFolder;
};

const restoreTargetOf = ({ folder }: RestoreTargetParams): StorageRestoreTarget | null => {
  if (folder.branch === '') {
    return null;
  }
  return {
    path: folder.path,
    repoRoot: folder.repoRoot,
    branch: folder.branch,
    origin: folder.origin,
    sessionId: folder.sessionId,
    mountId: folder.mountId,
    revision: folder.revision === null ? null : folder.revision + 1,
  };
};

const removedOutcome = ({ folder }: RestoreTargetParams): StorageRemoval => ({
  kind: 'removed',
  path: folder.path,
  sizeBytes: folder.sizeBytes ?? 0,
  restore: restoreTargetOf({ folder }),
});

const removeArchived = async ({
  get,
  folder,
  mode,
}: FolderRemovalParams): Promise<StorageRemoval> => {
  const { sessionId, mountId, revision } = folder;
  if (sessionId === null || mountId === null || revision === null) {
    return { kind: 'failed', path: folder.path, message: 'This folder has no session mount' };
  }
  const result = await runMountRemoval({
    get,
    mode,
    keepDirectory: false,
    finish: 'clear-path',
    expectedRevision: revision,
    target: {
      sessionId,
      mountId,
      projectId: null,
      repoRoot: folder.repoRoot,
      worktreePath: folder.path,
      branch: folder.branch,
      diskState: 'present',
      isRepoProject: true,
    },
    finishRow: async ({ decision, diskState }) => {
      if (decision.kind === 'kept') {
        return true;
      }
      return updateSessionMountLifecycle({
        db: tauriDatabase,
        sessionId,
        mountId,
        worktreePath: null,
        isAttached: false,
        diskState,
        expectedRevision: revision,
        updatedAt: isoNow(),
      });
    },
  });
  const decision = result.decision;
  switch (decision.kind) {
    case 'removed':
    case 'missing':
      return removedOutcome({ folder });
    case 'kept':
      return { kind: 'kept', path: folder.path, reasons: [], message: decision.reason };
    case 'failed':
      return { kind: 'failed', path: folder.path, message: decision.reason };
    default: {
      const exhaustive: never = decision;
      return exhaustive;
    }
  }
};

const removeInUse = async ({ get, folder, mode }: FolderRemovalParams): Promise<StorageRemoval> => {
  const { sessionId, mountId, revision } = folder;
  if (sessionId === null || mountId === null || revision === null) {
    return { kind: 'failed', path: folder.path, message: 'This folder has no session mount' };
  }
  const result = await get().removeMountWorktree({
    sessionId,
    mountId,
    mode,
    expected: { worktreePath: folder.path, branch: folder.branch, revision },
  });
  switch (result.kind) {
    case 'removed':
    case 'missing':
      return removedOutcome({ folder });
    case 'kept':
      return { kind: 'kept', path: folder.path, reasons: [], message: result.reason };
    case 'failed':
      return {
        kind: 'failed',
        path: folder.path,
        message: result.reason ?? "Couldn't remove this folder",
      };
    default: {
      const exhaustive: never = result.kind;
      return exhaustive;
    }
  }
};

const removeLedger = async ({
  get,
  folder,
  mode,
}: FolderRemovalParams): Promise<StorageRemoval> => {
  const result = await removeWorktreeFolder({
    repoPath: folder.repoRoot,
    path: folder.path,
    mode,
    allowLocalCommits: true,
  });
  if (result.kind === 'kept') {
    return { kind: 'kept', path: folder.path, reasons: result.reasons, message: null };
  }
  if (folder.ledgerId !== null) {
    await deleteWorktreeLedgerEntries({ db: tauriDatabase, ids: [folder.ledgerId] }).catch(
      (error: unknown) =>
        get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't drop the removed worktree from the list",
          error,
          severity: 'warning',
        }),
    );
  }
  return removedOutcome({ folder });
};

type KeptParams = {
  readonly folder: StorageFolder;
  readonly message: string;
};

const keptFor = ({ folder, message }: KeptParams) =>
  ({ kind: 'kept', path: folder.path, reasons: [], message }) satisfies StorageRemoval;

const removeHeldFree = async ({
  get,
  folder,
  mode,
}: FolderRemovalParams): Promise<StorageRemoval> => {
  const blocked =
    (await leadHoldBlockOf({
      sessionId: folder.sessionId,
      mountId: folder.mountId,
      isByHand: true,
    })) ??
    (await storageFolderBlockOf({
      get,
      path: folder.path,
      mountId: folder.mountId,
      isMovedWhole: true,
    }));
  if (blocked !== null) {
    return keptFor({ folder, message: blocked });
  }
  try {
    if (folder.origin === 'archived') {
      return await removeArchived({ get, folder, mode });
    }
    if (folder.origin === 'ledger') {
      return await removeLedger({ get, folder, mode });
    }
    return await removeInUse({ get, folder, mode });
  } catch (error) {
    return { kind: 'failed', path: folder.path, message: formatError(error) };
  }
};

type StorageRemovalParams = FolderRemovalParams & {
  readonly isReserved?: boolean;
};

export const removeStorageFolder = async ({
  get,
  folder,
  mode,
  isReserved = false,
}: StorageRemovalParams): Promise<StorageRemoval> => {
  if (folder.mountId === null || isReserved) {
    return removeHeldFree({ get, folder, mode });
  }
  return withMountsReserved({
    mountIds: [folder.mountId],
    run: () => removeHeldFree({ get, folder, mode }),
  });
};
