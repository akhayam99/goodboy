import { formatError } from '@goodboy/ui';
import {
  discardWorktreeTrash,
  trashWorktreeFolder,
  type WorktreeTrashRefusal,
  type WorktreeTrashReceipt,
} from '../../../features/storage/cleanup/cleanupWire';
import { CHECK_STATE } from '../notifications/errorRecovery';
import { removeStorageFolder } from '../storage/removeStorageFolder';
import type { StorageFolder } from '../storage/types';
import type { CleanupDoneEntry, GetFn } from './types';

const REFUSAL_COPY = {
  'not-safe': 'It has changes or work in progress, so it stayed',
  'unpushed-commits': 'It has commits that are not pushed, so it stayed',
  'writer-lease-held': 'An agent is writing in it, so it stayed',
  'no-trash': "The Trash isn't available, so it stayed",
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
};

const discardTrashCopy = async ({ get, receipt }: DiscardParams): Promise<void> => {
  await discardWorktreeTrash({ receipt }).catch((error: unknown) =>
    get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't take the unused worktree copy out of the Trash",
      error,
      severity: 'warning',
    }),
  );
};

export const cleanWorktreeItem = async ({
  get,
  folder,
  id,
  label,
}: Params): Promise<CleanWorktreeResult> => {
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
  const outcome = await removeStorageFolder({ get, folder, mode: 'safe' });
  if (outcome.kind !== 'removed' || outcome.restore === null) {
    await discardTrashCopy({ get, receipt });
    const message =
      outcome.kind === 'removed'
        ? 'It cannot be put back, so it stayed'
        : outcome.kind === 'kept'
          ? (outcome.message ?? 'It is in use, so it stayed')
          : outcome.message;
    return { kind: 'failed', message };
  }
  if (folder.sessionId !== null && folder.mountId !== null) {
    await get().settleMountCleanup({
      sessionId: folder.sessionId,
      mountId: folder.mountId,
      outcome: 'removed',
    });
  }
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
