import type {
  SetFn,
  GetFn,
  RemoveStorageFoldersParams,
  StorageRemoval,
  StorageRemovalSummary,
} from './types';
import { READ_FAILED } from '../notifications/errorRecovery';
import { announceWorktreesChanged } from './announceWorktreesChanged';
import { storageFolderBucket } from './classifyStorageFolder';
import { markStorageRemoving } from './markStorageRemoving';
import { removeStorageFolder } from './removeStorageFolder';

export const removeStorageFolders = (set: SetFn, get: GetFn) => {
  return async ({
    paths,
    mode,
    isSkippingKept = false,
  }: RemoveStorageFoldersParams): Promise<StorageRemovalSummary> => {
    const outcomes: Array<StorageRemoval> = [];
    const changedRoots: Array<string> = [];
    for (const path of paths) {
      const folder = get().storageFolders.find((candidate) => candidate.path === path);
      if (folder === undefined) {
        continue;
      }
      if (isSkippingKept && storageFolderBucket({ folder, now: Date.now() }) === 'kept') {
        outcomes.push({
          kind: 'kept',
          path,
          reasons: [],
          message: 'you chose to keep it',
        });
        continue;
      }
      markStorageRemoving({ set, path });
      const outcome = await removeStorageFolder({ get, folder, mode });
      outcomes.push(outcome);
      if (outcome.kind === 'removed' && folder.origin !== 'in-use') {
        changedRoots.push(folder.repoRoot);
      }
      set((state) => {
        const removing = Object.fromEntries(
          Object.entries(state.storageRemovingPaths).filter(([candidate]) => candidate !== path),
        );
        return {
          storageRemovingPaths: removing,
          storageFolders:
            outcome.kind === 'removed'
              ? state.storageFolders.filter((candidate) => candidate.path !== path)
              : state.storageFolders,
        };
      });
    }
    const removed = outcomes.filter((outcome) => outcome.kind === 'removed');
    const summary: StorageRemovalSummary = {
      removed: removed.length,
      freedBytes: removed.reduce(
        (sum, outcome) => sum + (outcome.kind === 'removed' ? outcome.sizeBytes : 0),
        0,
      ),
      kept: outcomes.filter((outcome) => outcome.kind !== 'removed'),
      restorable: removed.flatMap((outcome) =>
        outcome.kind === 'removed' && outcome.restore !== null ? [outcome.restore] : [],
      ),
      undo: null,
      isUndoing: false,
    };
    set({ storageOutcome: summary });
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
    await announceWorktreesChanged({ get, repoRoots: changedRoots });
    return summary;
  };
};
