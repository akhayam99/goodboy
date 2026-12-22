import { formatError } from '@goodboy/ui';
import { announceWorktreesChanged } from '../storage/announceWorktreesChanged';
import { cleanFileItems } from './cleanFileItems';
import { cleanWorktreeItem } from './cleanWorktreeItem';
import { cleanupItemsOf, cleanupWorktreeId } from './cleanupItemsOf';
import { markCleanupRunning } from './markCleanupRunning';
import { refreshCleanupLists } from './refreshCleanupLists';
import type { CleanupDone, CleanupDoneEntry, CleanupFailure, CleanupRunParams } from './types';
import type { SliceDeps } from '../../slice-types';
import { liveTerminalsByFolder } from '../../../features/storage/liveTerminalsByFolder';

type DoneParams = {
  readonly previous: CleanupDone | null;
  readonly entries: ReadonlyArray<CleanupDoneEntry>;
};

const doneAfter = ({ previous, entries }: DoneParams): CleanupDone | null => {
  if (entries.length === 0) {
    return previous;
  }
  const kept = previous === null || previous.isUndoing ? [] : previous.entries;
  return {
    entries: [...kept, ...entries],
    isUndoing: false,
    undoFailures: [],
    restoredCount: null,
  };
};

export const runCleanup = ({ set, get }: SliceDeps) => {
  return async ({ ids, isBulk = false }: CleanupRunParams): Promise<void> => {
    const state = get();
    if (state.cleanupDone?.isUndoing === true) {
      return;
    }
    if (Object.keys(state.cleanupRunning).length > 0 || ids.length === 0) {
      return;
    }
    const folders = state.storageFolders;
    const offered = cleanupItemsOf({
      folders,
      roots: state.storageRoots,
      files: state.cleanupFiles,
      mergedMountIds: state.cleanupMergedMountIds,
      terminals: liveTerminalsByFolder({ folders, tabs: state.terminalTabs }),
      snapshot: state.monitorSnapshot,
      now: Date.now(),
    }).filter((item) => ids.includes(item.id));
    if (offered.length === 0) {
      return;
    }
    const worktreeItems = offered.filter((candidate) => candidate.group === 'worktrees');
    markCleanupRunning({
      set,
      ids: offered.map((item) => item.id),
      worktreeCount: worktreeItems.length,
      isBulk,
    });
    const done: Array<CleanupDoneEntry> = [];
    const failures: Record<string, CleanupFailure> = {};
    const changedRoots: Array<string> = [];
    for (const item of worktreeItems) {
      const folder = folders.find((found) => cleanupWorktreeId({ path: found.path }) === item.id);
      if (folder === undefined) {
        continue;
      }
      const result = await cleanWorktreeItem({ get, folder, id: item.id, label: item.label });
      set((current) => ({
        cleanupProgress:
          current.cleanupProgress === null
            ? null
            : { ...current.cleanupProgress, done: current.cleanupProgress.done + 1 },
      }));
      if (result.kind === 'done') {
        done.push(result.entry);
        changedRoots.push(folder.repoRoot);
        continue;
      }
      failures[item.id] = { message: result.message, moved: [], stayed: [] };
    }
    const fileIds = offered
      .filter((candidate) => candidate.group !== 'worktrees')
      .map((candidate) => candidate.id);
    const files = state.cleanupFiles.filter((file) => fileIds.includes(file.id));
    if (files.length > 0) {
      set({ cleanupProgress: { isBulk, done: 0, total: null } });
      try {
        const cleaned = await cleanFileItems({ get, items: files });
        done.push(...cleaned.done);
        Object.assign(failures, cleaned.failures);
      } catch (error) {
        for (const file of files) {
          failures[file.id] = { message: formatError(error), moved: [], stayed: [] };
        }
      }
    }
    set((current) => ({
      cleanupProgress: null,
      cleanupRunning: Object.fromEntries(
        Object.entries(current.cleanupRunning).filter(
          ([id]) => !offered.some((item) => item.id === id),
        ),
      ),
      cleanupFailures: { ...current.cleanupFailures, ...failures },
      cleanupDone: doneAfter({ previous: current.cleanupDone, entries: done }),
    }));
    await refreshCleanupLists({ get });
    await announceWorktreesChanged({ get, repoRoots: changedRoots });
  };
};
