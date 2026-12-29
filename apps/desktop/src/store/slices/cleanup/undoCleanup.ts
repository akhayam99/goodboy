import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import {
  restoreCleanup,
  restoreTrashedWorktree,
  type CleanupRestoreRefusal,
} from '../../../features/storage/cleanup/cleanupWire';
import { READ_FAILED } from '../notifications/errorRecovery';
import { announceWorktreesChanged } from '../storage/announceWorktreesChanged';
import { reattachRestoredMount } from '../storage/reattachRestoredMount';
import { RESTORE_REFUSAL_COPY } from '../storage/restoreRefusalCopy';
import type { SliceDeps } from '../../slice-types';
import { refreshCleanupLists } from './refreshCleanupLists';
import type { CleanupDoneEntry, CleanupUndoFailure } from './types';
import { cleanedPlace } from '../../../shared/platform/cleanedPlace';
import { isOffered } from '../../../shared/platform/isOffered';

const RESTORE_PLACE_COPY = {
  'not-in-trash': isOffered({ thing: 'trash' })
    ? 'it is not in the Trash folder this app uses'
    : "it is not in Goodboy's folder",
  'unknown-place': 'it came from a place the cleanup does not touch',
  'gone-from-trash': `it is no longer in ${cleanedPlace({ at: 'middle' })}`,
  'place-taken': 'something already exists in its place',
} as const satisfies Record<CleanupRestoreRefusal, string>;

type EntryParams = {
  readonly entry: CleanupDoneEntry;
};

type EntryResult = {
  readonly left: CleanupDoneEntry | null;
  readonly failures: ReadonlyArray<CleanupUndoFailure>;
};

const restoreEntry = async ({ entry }: EntryParams): Promise<EntryResult> => {
  const restore = entry.restore;
  if (restore.kind === 'files') {
    const outcomes = await restoreCleanup({ moves: restore.moves });
    const failures = outcomes.flatMap((outcome) => {
      if (outcome.status === 'refused') {
        return [{ label: entry.label, message: RESTORE_PLACE_COPY[outcome.reason] }];
      }
      return outcome.status === 'failed' ? [{ label: entry.label, message: outcome.message }] : [];
    });
    const restoredPaths = new Set(
      outcomes.flatMap((outcome) => (outcome.status === 'restored' ? [outcome.path] : [])),
    );
    const moves = restore.moves.filter((move) => !restoredPaths.has(move.from));
    return {
      left: moves.length === 0 ? null : { ...entry, restore: { kind: 'files', moves } },
      failures,
    };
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
      left: entry,
      failures: [{ label: entry.label, message: RESTORE_REFUSAL_COPY[result.reason] }],
    };
  }
  const problem = await reattachRestoredMount({ target });
  return {
    left: null,
    failures: problem === null ? [] : [{ label: entry.label, message: problem }],
  };
};

export const undoCleanup = ({ set, get }: SliceDeps) => {
  return async (): Promise<void> => {
    const done = get().cleanupDone;
    if (done === null || done.isUndoing || done.entries.length === 0) {
      return;
    }
    if (Object.keys(get().cleanupRunning).length > 0) {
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
        if (result.left !== null) {
          remaining.push(result.left);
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
        .catch((error: unknown) =>
          get().reportError({
            recovery: READ_FAILED,
            title: "Couldn't load the folders of a session after Undo",
            error,
            severity: 'warning',
            sessionId,
          }),
        );
    }
    set({
      cleanupDone: {
        entries: remaining,
        isUndoing: false,
        undoFailures: failures,
        restoredCount: entries.length - remaining.length,
      },
    });
    await refreshCleanupLists({ get });
    await announceWorktreesChanged({ get, repoRoots: changedRoots });
  };
};
