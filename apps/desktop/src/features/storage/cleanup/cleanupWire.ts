import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { WorktreeRestoreResult } from '../../worktree/worktree';

export type CleanupKind = 'scratch' | 'snapshot' | 'dev-copy' | 'browser-store';

export type CleanupReason =
  'scratch' | 'snapshot-older' | 'snapshot-other-name' | 'dev-copy' | 'browser-store';

export type CleanupCandidate = {
  readonly id: string;
  readonly kind: CleanupKind;
  readonly name: string;
  readonly paths: ReadonlyArray<string>;
  readonly bytes: number;
  readonly modifiedAt: number;
  readonly reason: CleanupReason;
};

export type CleanupMove = {
  readonly from: string;
  readonly to: string;
};

export type CleanupRefusal = 'not-offered' | 'session-active';

export type CleanupOutcome =
  | { readonly status: 'moved'; readonly id: string; readonly moves: ReadonlyArray<CleanupMove> }
  | { readonly status: 'refused'; readonly id: string; readonly reason: CleanupRefusal }
  | {
      readonly status: 'failed';
      readonly id: string;
      readonly message: string;
      readonly moved: ReadonlyArray<CleanupMove>;
      readonly stayed: ReadonlyArray<string>;
    };

export type CleanupRestoreRefusal =
  'not-in-trash' | 'unknown-place' | 'gone-from-trash' | 'place-taken';

export type CleanupRestoreOutcome =
  | { readonly status: 'restored'; readonly path: string }
  | { readonly status: 'refused'; readonly path: string; readonly reason: CleanupRestoreRefusal }
  | { readonly status: 'failed'; readonly path: string; readonly message: string };

export type WorktreeTrashReceipt = {
  readonly trashDir: string;
  readonly adminName: string;
  readonly bytes: number;
};

export type WorktreeTrashRefusal =
  'not-safe' | 'unpushed-commits' | 'writer-lease-held' | 'no-trash';

export type WorktreeTrashResult =
  | { readonly kind: 'trashed'; readonly receipt: WorktreeTrashReceipt }
  | { readonly kind: 'refused'; readonly reason: WorktreeTrashRefusal };

export type CleanupKept = {
  readonly name: string;
  readonly bytes: number;
};

export type CleanupScan = {
  readonly offered: ReadonlyArray<CleanupCandidate>;
  readonly kept: ReadonlyArray<CleanupKept>;
};

export const scanCleanup = (): Promise<CleanupScan> => invokeCommand<CleanupScan>('cleanup_scan');

type TrashParams = {
  readonly ids: ReadonlyArray<string>;
  readonly protectedSessionIds: ReadonlyArray<string>;
};

export const trashCleanup = ({
  ids,
  protectedSessionIds,
}: TrashParams): Promise<ReadonlyArray<CleanupOutcome>> =>
  invokeCommand<ReadonlyArray<CleanupOutcome>>('cleanup_trash', {
    request: { ids, protectedSessionIds },
  });

type RestoreParams = {
  readonly moves: ReadonlyArray<CleanupMove>;
};

export const restoreCleanup = ({
  moves,
}: RestoreParams): Promise<ReadonlyArray<CleanupRestoreOutcome>> =>
  invokeCommand<ReadonlyArray<CleanupRestoreOutcome>>('cleanup_restore', { request: { moves } });

type WorktreeTarget = {
  readonly repoPath: string;
  readonly path: string;
};

export const trashWorktreeFolder = ({
  repoPath,
  path,
}: WorktreeTarget): Promise<WorktreeTrashResult> =>
  invokeCommand<WorktreeTrashResult>('worktree_cleanup_trash', { repoPath, path });

type WorktreeRestoreParams = WorktreeTarget & {
  readonly branch: string;
  readonly receipt: WorktreeTrashReceipt;
};

export const restoreTrashedWorktree = ({
  repoPath,
  path,
  branch,
  receipt,
}: WorktreeRestoreParams): Promise<WorktreeRestoreResult> =>
  invokeCommand<WorktreeRestoreResult>('worktree_cleanup_restore', {
    repoPath,
    path,
    branch,
    receipt,
  });

type DiscardParams = {
  readonly receipt: WorktreeTrashReceipt;
  readonly path: string;
};

export type WorktreeDiscardResult =
  { readonly kind: 'discarded' } | { readonly kind: 'kept-original-gone' };

export const discardWorktreeTrash = ({
  receipt,
  path,
}: DiscardParams): Promise<WorktreeDiscardResult> =>
  invokeCommand<WorktreeDiscardResult>('worktree_cleanup_discard', { receipt, path });
