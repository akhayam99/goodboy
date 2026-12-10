import type {
  ArtifactId,
  ArtifactKind,
  MountId,
  SessionId,
  WorkspaceId,
  WorktreeRemovalMode,
  WorktreeRemovalReason,
} from '@goodboy/types';
import type { TerminalTab } from '../../../shared/types/terminal';
import type { WorktreeFolderFacts } from '../../../features/worktree/worktree';

export type { SetFn, GetFn } from '../../slice-types';

type StorageFolderOrigin = 'in-use' | 'archived' | 'ledger';

export type StorageFolderWhy =
  'active-session' | 'archived-session' | 'deleted-session' | 'no-session' | 'kept-by-goodboy';

export type StorageFolderTerminals = ReadonlyMap<string, ReadonlyArray<TerminalTab>>;

export type StorageFolderStatus =
  | 'in-use'
  | 'checking'
  | 'safe'
  | 'terminal-open'
  | 'dirty'
  | 'writing'
  | 'operation'
  | 'not-tracked'
  | 'unavailable';

export type StorageBucket = 'review' | 'in-use' | 'kept';

export type StorageFolder = {
  readonly path: string;
  readonly repoRoot: string;
  readonly branch: string;
  readonly origin: StorageFolderOrigin;
  readonly why: StorageFolderWhy;
  readonly sessionId: SessionId | null;
  readonly sessionGoal: string | null;
  readonly mountId: MountId | null;
  readonly revision: number | null;
  readonly ledgerId: string | null;
  readonly workspaceId: WorkspaceId | null;
  readonly sessionActivityAt: number | null;
  readonly sizeBytes: number | null;
  readonly sizedAt: number | null;
  readonly facts: WorktreeFolderFacts | null;
  readonly keptAt: number | null;
  readonly keptUntil: number | null;
};

export type StorageRoot = {
  readonly repoRoot: string;
  readonly projectName: string;
  readonly workspaceId: WorkspaceId | null;
  readonly workspaceName: string | null;
  readonly isDisconnected: boolean;
};

export type StorageStats = {
  readonly databaseBytes: number;
  readonly archivedSessionCount: number;
  readonly archivedTranscriptRows: number;
  readonly archivedTranscriptBytes: number;
  readonly snapshotBytes: number;
  readonly snapshotCount: number;
  readonly savedVersionsBytes: number;
  readonly appDataFolder: string | null;
  readonly diskFreeBytes: number | null;
  readonly checkedAt: number;
};

export type StorageFilter = 'review' | 'in-use' | 'kept';

export type StorageFocus = {
  readonly filter?: StorageFilter;
  readonly section?: 'cleanup';
};

export type StorageScope =
  | { readonly kind: 'workspace'; readonly id: WorkspaceId }
  | { readonly kind: 'removed' }
  | { readonly kind: 'all' };

export type StorageRestoreTarget = {
  readonly path: string;
  readonly repoRoot: string;
  readonly branch: string;
  readonly origin: StorageFolderOrigin;
  readonly sessionId: SessionId | null;
  readonly mountId: MountId | null;
  readonly revision: number | null;
};

export type StorageRemoval =
  | {
      readonly kind: 'removed';
      readonly path: string;
      readonly sizeBytes: number;
      readonly restore: StorageRestoreTarget | null;
    }
  | {
      readonly kind: 'kept';
      readonly path: string;
      readonly reasons: ReadonlyArray<WorktreeRemovalReason>;
      readonly message: string | null;
    }
  | { readonly kind: 'failed'; readonly path: string; readonly message: string };

type StorageUndoOutcome = {
  readonly restored: number;
  readonly failed: ReadonlyArray<{ readonly path: string; readonly message: string }>;
};

export type StorageRemovalSummary = {
  readonly removed: number;
  readonly freedBytes: number;
  readonly kept: ReadonlyArray<StorageRemoval>;
  readonly restorable: ReadonlyArray<StorageRestoreTarget>;
  readonly undo: StorageUndoOutcome | null;
  readonly isUndoing: boolean;
};

export type RemoveStorageFoldersParams = {
  readonly paths: ReadonlyArray<string>;
  readonly mode: WorktreeRemovalMode;
  readonly isSkippingKept?: boolean;
};

export type MeasureStorageSizesParams = {
  readonly isForced?: boolean;
  readonly paths?: ReadonlyArray<string>;
};

export type KeepStorageFolderParams = {
  readonly path: string;
  readonly days: number | null;
  readonly isStopping?: boolean;
};

export type StorageSizeCache = Readonly<
  Record<string, { readonly sizeBytes: number; readonly sizedAt: number }>
>;

export type StorageArtifact = {
  readonly id: ArtifactId;
  readonly kind: ArtifactKind;
  readonly title: string;
  readonly sessionGoal: string;
  readonly deletedAt: number;
  readonly updatedAt: number;
  readonly openedAt: number | null;
  readonly keptAt: number | null;
  readonly keptUntil: number | null;
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
  readonly workspaceName: string;
  readonly workspaceSlug: string;
  readonly folder: string;
  readonly sizeBytes: number | null;
};

export type StorageArtifactFilter = 'review' | 'kept';

export type KeepStorageArtifactParams = {
  readonly id: ArtifactId;
  readonly days: number | null;
  readonly isStopping?: boolean;
};

export type DeleteStorageArtifactsParams = {
  readonly ids: ReadonlyArray<ArtifactId>;
  readonly isSkippingKept?: boolean;
};

export type StorageArtifactDeletion = {
  readonly deleted: number;
  readonly skipped: ReadonlyArray<ArtifactId>;
  readonly failed: ReadonlyArray<{ readonly id: ArtifactId; readonly message: string }>;
};
