import { formatError } from '@goodboy/ui';
import {
  discardWorktreeTrash,
  trashWorktreeFolder,
  type WorktreeTrashRefusal,
  type WorktreeTrashReceipt,
} from '../../../features/storage/cleanup/cleanupWire';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { leadHoldBlockOf } from '../storage/leadHoldBlockOf';
import { withMountsReserved } from '../../runtime/auto/mountGuard/withMountsReserved';
import { removeStorageFolder } from '../storage/removeStorageFolder';
import type { StorageFolder } from '../storage/types';
import type { CleanupDoneEntry, GetFn } from './types';
import { cleanedPlace } from '../../../shared/platform/cleanedPlace';

const REFUSAL_COPY = {
  'not-safe': 'It has changes or work in progress, so it stayed',
  'unpushed-commits': 'It has commits that are not pushed, so it stayed',
  'writer-lease-held': 'An agent is writing in it, so it stayed',
  'no-trash': `${cleanedPlace({ at: 'start' })} isn't available, so it stayed`,
} as const satisfies Record<WorktreeTrashRefusal, string>;

type Params = {
  readonly get: GetFn;
  readonly folder: StorageFolder;
  readonly id: string;
  readonly label: string;
};

export type CleanWorktreeResult =
  | { readonly kind: 'done'; readonly entry: CleanupDoneEntry }
  | { readonly kind: 'failed'; readonly message: string };

type DiscardParams = {
  readonly get: GetFn;
  readonly receipt: WorktreeTrashReceipt;
  readonly path: string;
};

const TRASH_COPY_KEPT = `Part of it may be gone, and a full copy is in ${cleanedPlace({ at: 'middle' })}`;

const discardTrashCopy = async ({ get, receipt, path }: DiscardParams): Promise<boolean> => {
  try {
    const result = await discardWorktreeTrash({ receipt, path });
    return result.kind === 'kept-original-gone';
  } catch (error) {
    await get().reportError({
      recovery: CHECK_STATE,
      title: `Couldn't take the unused worktree copy out of ${cleanedPlace({ at: 'middle' })}`,
      error,
      severity: 'warning',
    });
    return false;
  }
};

type SettleParams = {
  readonly get: GetFn;
  readonly folder: StorageFolder;
};

const settleRemoved = async ({ get, folder }: SettleParams): Promise<void> => {
  if (folder.sessionId === null || folder.mountId === null) {
    return;
  }
  try {
    await get().settleMountCleanup({
      sessionId: folder.sessionId,
      mountId: folder.mountId,
      outcome: 'removed',
    });
  } catch (error) {
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't mark the removed worktree as cleaned up",
      error,
      severity: 'warning',
      sessionId: folder.sessionId,
    });
  }
};

const cleanReserved = async ({ get, folder, id, label }: Params): Promise<CleanWorktreeResult> => {
  const held = await leadHoldBlockOf({
    sessionId: folder.sessionId,
    mountId: folder.mountId,
    isByHand: true,
  });
  if (held !== null) {
    return { kind: 'failed', message: held };
  }
  let receipt: WorktreeTrashReceipt;
  try {
    const trashed = await trashWorktreeFolder({ repoPath: folder.repoRoot, path: folder.path });
    if (trashed.kind === 'refused') {
      return { kind: 'failed', message: REFUSAL_COPY[trashed.reason] };
    }
    receipt = trashed.receipt;
  } catch (error) {
    return { kind: 'failed', message: formatError(error) };
  }
  const outcome = await removeStorageFolder({ get, folder, mode: 'safe', isReserved: true });
  if (outcome.kind !== 'removed' || outcome.restore === null) {
    const isCopyKept = await discardTrashCopy({ get, receipt, path: folder.path });
    if (isCopyKept) {
      return { kind: 'failed', message: TRASH_COPY_KEPT };
    }
    const message =
      outcome.kind === 'removed'
        ? 'It cannot be put back, so it stayed'
        : outcome.kind === 'kept'
          ? (outcome.message ?? 'It is in use, so it stayed')
          : outcome.message;
    return { kind: 'failed', message };
  }
  await settleRemoved({ get, folder });
  return {
    kind: 'done',
    entry: {
      id,
      label,
      bytes: folder.sizeBytes ?? receipt.bytes,
      restore: { kind: 'worktree', target: outcome.restore, receipt },
    },
  };
};

export const cleanWorktreeItem = async ({
  get,
  folder,
  id,
  label,
}: Params): Promise<CleanWorktreeResult> => {
  const { mountId } = folder;
  if (mountId === null) {
    return cleanReserved({ get, folder, id, label });
  }
  return withMountsReserved({
    mountIds: [mountId],
    run: () => cleanReserved({ get, folder, id, label }),
  });
};
