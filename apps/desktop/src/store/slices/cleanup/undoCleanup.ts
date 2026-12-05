import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import {
  restoreCleanup,
  restoreTrashedWorktree,
} from '../../../features/storage/cleanup/cleanupWire';
import { announceWorktreesChanged } from '../storage/announceWorktreesChanged';
import { reattachRestoredMount } from '../storage/reattachRestoredMount';
import { RESTORE_REFUSAL_COPY } from '../storage/restoreRefusalCopy';
import type { SliceDeps } from '../../slice-types';
import type { CleanupDoneEntry, CleanupUndoFailure } from './types';

type EntryParams = {
  readonly entry: CleanupDoneEntry;
};

type EntryResult = {
  readonly isRestored: boolean;
  readonly failures: ReadonlyArray<CleanupUndoFailure>;
};

const restoreEntry = async ({ entry }: EntryParams): Promise<EntryResult> => {
  const restore = entry.restore;
  if (restore.kind === 'files') {
    const outcomes = await restoreCleanup({ moves: restore.moves });
    const failures = outcomes.flatMap((outcome) =>
      outcome.status === 'failed' ? [{ label: entry.label, message: outcome.message }] : [],
    );
    return { isRestored: failures.length === 0, failures };
  }
  const { target, receipt } = restore;
  const result = await restoreTrashedWorktree({
    repoPath: target.repoRoot,
    path: target.path,
    branch: target.branch,
    receipt,
  });
  if (result.kind === 'refused') {
    return {
      isRestored: false,
      failures: [{ label: entry.label, message: RESTORE_REFUSAL_COPY[result.reason] }],
    };
  }
  const problem = await reattachRestoredMount({ target });
  return {
    isRestored: problem === null,
    failures: problem === null ? [] : [{ label: entry.label, message: problem }],
  };
};

export const undoCleanup = ({ set, get }: SliceDeps) => {
  return async (): Promise<void> => {
    const done = get().cleanupDone;
    if (done === null || done.isUndoing || done.entries.length === 0) {
      return;
    }
    const entries = done.entries;
    set({ cleanupDone: { ...done, isUndoing: true } });
    const remaining: Array<CleanupDoneEntry> = [];
    const failures: Array<CleanupUndoFailure> = [];
    const reattached = new Set<SessionId>();
    const changedRoots: Array<string> = [];
    for (const entry of entries) {
      try {
        const result = await restoreEntry({ entry });
        failures.push(...result.failures);
        if (!result.isRestored) {
          remaining.push(entry);
          continue;
        }
        if (entry.restore.kind === 'worktree') {
          changedRoots.push(entry.restore.target.repoRoot);
          const sessionId = entry.restore.target.sessionId;
          if (entry.restore.target.origin === 'in-use' && sessionId !== null) {
            reattached.add(sessionId);
          }
        }
      } catch (error) {
        failures.push({ label: entry.label, message: formatError(error) });
        remaining.push(entry);
      }
    }
    for (const sessionId of reattached) {
      await get()
        .loadSessionMounts({ sessionId })
        .catch(() => undefined);
    }
    set({
      cleanupDone: {
        entries: remaining,
        isUndoing: false,
        undoFailures: failures,
        restoredCount: entries.length - remaining.length,
      },
    });
    await get()
      .loadStorage({ shouldMeasureAll: false })
      .catch(() => undefined);
    await get()
      .loadCleanup()
      .catch(() => undefined);
    await announceWorktreesChanged({ get, repoRoots: changedRoots });
  };
};
