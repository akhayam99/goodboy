import type { SessionId } from '@goodboy/types';
import type {
  CleanupMove,
  WorktreeTrashReceipt,
} from '../../../features/storage/cleanup/cleanupWire';
import type { StorageRestoreTarget } from '../storage/types';

export type { SetFn, GetFn } from '../../slice-types';

export type CleanupGroup = 'worktrees' | 'scratch' | 'snapshots' | 'dev-copies' | 'browser-stores';

export type CleanupFileItem = {
  readonly id: string;
  readonly group: Exclude<CleanupGroup, 'worktrees'>;
  readonly label: string;
  readonly why: string;
  readonly bytes: number;
  readonly paths: ReadonlyArray<string>;
  readonly sessionId: SessionId | null;
};

export type CleanupItem = {
  readonly id: string;
  readonly group: CleanupGroup;
  readonly label: string;
  readonly why: string;
  readonly bytes: number | null;
};

export type CleanupFailure = {
  readonly message: string;
  readonly moved: ReadonlyArray<string>;
  readonly stayed: ReadonlyArray<string>;
};

export type CleanupRestore =
  | {
      readonly kind: 'worktree';
      readonly target: StorageRestoreTarget;
      readonly receipt: WorktreeTrashReceipt;
    }
  | { readonly kind: 'files'; readonly moves: ReadonlyArray<CleanupMove> };

export type CleanupDoneEntry = {
  readonly id: string;
  readonly label: string;
  readonly bytes: number;
  readonly restore: CleanupRestore;
};

export type CleanupUndoFailure = {
  readonly label: string;
  readonly message: string;
};

export type CleanupDone = {
  readonly entries: ReadonlyArray<CleanupDoneEntry>;
  readonly isUndoing: boolean;
  readonly undoFailures: ReadonlyArray<CleanupUndoFailure>;
  readonly restoredCount: number | null;
};

export type CleanupStatus = 'idle' | 'ready' | 'failed';

export type CleanupRunParams = {
  readonly ids: ReadonlyArray<string>;
  readonly isBulk?: boolean;
};
