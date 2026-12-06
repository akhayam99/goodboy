import { READ_FAILED } from '../notifications/errorRecovery';
import { formatError } from '@goodboy/ui';
import { restoreWorktreeFolder } from '../../../features/worktree/worktree';
import type { SliceDeps } from '../../slice-types';
import { announceWorktreesChanged } from './announceWorktreesChanged';
import { reattachRestoredMount } from './reattachRestoredMount';
import { RESTORE_REFUSAL_COPY } from './restoreRefusalCopy';
import type { StorageRestoreTarget } from './types';

type RestoreParams = {
  readonly target: StorageRestoreTarget;
};

const restoreOne = async ({ target }: RestoreParams): Promise<string | null> => {
  const result = await restoreWorktreeFolder({
    repoPath: target.repoRoot,
    path: target.path,
    branch: target.branch,
  });
  if (result.kind === 'refused') {
    return RESTORE_REFUSAL_COPY[result.reason];
  }
  return reattachRestoredMount({ target });
};

export const undoStorageRemoval = ({ set, get }: SliceDeps) => {
  return async (): Promise<void> => {
    const outcome = get().storageOutcome;
    if (outcome === null || outcome.isUndoing || outcome.restorable.length === 0) {
      return;
    }
    const targets = outcome.restorable;
    set({ storageOutcome: { ...outcome, isUndoing: true } });
    const restored = new Set<string>();
    const failed: Array<{ readonly path: string; readonly message: string }> = [];
    for (const target of targets) {
      let problem: string | null;
      try {
        problem = await restoreOne({ target });
      } catch (error) {
        failed.push({ path: target.path, message: formatError(error) });
        continue;
      }
      if (problem === null) {
        restored.add(target.path);
        continue;
      }
      failed.push({ path: target.path, message: problem });
    }
    const reattached = new Set(
      targets.flatMap((target) =>
        target.origin === 'in-use' && target.sessionId !== null && restored.has(target.path)
          ? [target.sessionId]
          : [],
      ),
    );
    for (const sessionId of reattached) {
      try {
        await get().loadSessionMounts({ sessionId });
      } catch (error) {
        await get().reportError({
          recovery: READ_FAILED,
          title: "Couldn't refresh the session's worktrees",
          error,
          sessionId,
        });
      }
    }
    set((state) => {
      if (state.storageOutcome === null || state.storageOutcome.restorable !== targets) {
        return {};
      }
      return {
        storageOutcome: {
          ...state.storageOutcome,
          isUndoing: false,
          restorable: targets.filter((target) => !restored.has(target.path)),
          undo: { restored: restored.size, failed },
        },
      };
    });
    try {
      await get().loadStorage();
    } catch (error) {
      await get().reportError({ recovery: READ_FAILED, title: "Couldn't refresh Storage", error });
    }
    await announceWorktreesChanged({
      get,
      repoRoots: targets.flatMap((target) => (restored.has(target.path) ? [target.repoRoot] : [])),
    });
  };
};
