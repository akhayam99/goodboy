import { formatError } from '@goodboy/ui';
import { announceWorktreesChanged } from '../storage/announceWorktreesChanged';
import { cleanFileItems } from './cleanFileItems';
import { cleanWorktreeItem } from './cleanWorktreeItem';
import { cleanupItemsOf, cleanupWorktreeId } from './cleanupItemsOf';
import type {
  CleanupDone,
  CleanupDoneEntry,
  CleanupFailure,
  CleanupRunParams,
  GetFn,
} from './types';
import type { SliceDeps } from '../../slice-types';
import { liveTerminalsByFolder } from '../../../features/storage/liveTerminalsByFolder';

type Reload = {
  readonly get: GetFn;
};

const reload = async ({ get }: Reload): Promise<void> => {
  await get()
    .loadStorage({ shouldMeasureAll: false })
    .catch(() => undefined);
  await get()
    .loadCleanup()
    .catch(() => undefined);
};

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
  return async ({ ids }: CleanupRunParams): Promise<void> => {
    const state = get();
    const wanted = ids.filter((id) => state.cleanupRunning[id] !== true);
    if (wanted.length === 0) {
      return;
    }
    const folders = state.storageFolders;
    const offered = cleanupItemsOf({
      folders,
      roots: state.storageRoots,
      files: state.cleanupFiles,
      mergedMountIds: state.cleanupMergedMountIds,
      terminals: liveTerminalsByFolder({ folders, tabs: state.terminalTabs }),
      now: Date.now(),
    }).filter((item) => wanted.includes(item.id));
    if (offered.length === 0) {
      return;
    }
    set((current) => ({
      cleanupRunning: {
        ...current.cleanupRunning,
        ...Object.fromEntries(offered.map((item) => [item.id, true as const])),
      },
      cleanupFailures: Object.fromEntries(
        Object.entries(current.cleanupFailures).filter(
          ([id]) => !offered.some((item) => item.id === id),
        ),
      ),
    }));
    const done: Array<CleanupDoneEntry> = [];
    const failures: Record<string, CleanupFailure> = {};
    const changedRoots: Array<string> = [];
    for (const item of offered.filter((candidate) => candidate.group === 'worktrees')) {
      const folder = folders.find((found) => cleanupWorktreeId({ path: found.path }) === item.id);
      if (folder === undefined) {
        continue;
      }
      const result = await cleanWorktreeItem({ get, folder, id: item.id, label: item.label });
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
      cleanupRunning: Object.fromEntries(
        Object.entries(current.cleanupRunning).filter(
          ([id]) => !offered.some((item) => item.id === id),
        ),
      ),
      cleanupFailures: { ...current.cleanupFailures, ...failures },
      cleanupDone: doneAfter({ previous: current.cleanupDone, entries: done }),
    }));
    await reload({ get });
    await announceWorktreesChanged({ get, repoRoots: changedRoots });
  };
};
