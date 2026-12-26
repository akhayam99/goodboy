import type { MountId, SessionId } from '@goodboy/types';
import type { FolderWriter } from './folderWriter';
import type { UncommittedFile } from '../../../features/worktree/uncommittedFiles';

import type { CommitDraft } from './state';

export type FolderTarget = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly worktreePath: string;
};

export type CommitMountFilesParams = FolderTarget & {
  readonly branch: string;
  readonly head: string;
  readonly files: ReadonlyArray<UncommittedFile>;
  readonly message: string;
};

export type CommitMountResult =
  | { readonly kind: 'committed' }
  | { readonly kind: 'changed'; readonly paths: ReadonlyArray<string> }
  | {
      readonly kind: 'blocked';
      readonly reason: string;
      readonly writer?: FolderWriter | null;
    }
  | { readonly kind: 'refused'; readonly output: string };

export type RestoreMountFileParams = FolderTarget & {
  readonly path: string;
  readonly branch: string;
  readonly head: string;
  readonly baseBranch: string | null;
  readonly base: string;
};

type PanelParams = {
  readonly mountId: MountId;
};

export type FixCommitParams = Pick<FolderTarget, 'sessionId' | 'mountId'> & {
  readonly output: string;
};

export type FolderWritesSlice = {
  openCommitPanel(params: PanelParams): void;
  closeCommitPanel(): void;
  amendCommitDraft(params: Partial<CommitDraft>): void;
  commitMountFiles(params: CommitMountFilesParams): Promise<CommitMountResult>;
  fixCommitWithAgent(params: FixCommitParams): Promise<void>;
  restoreMountFile(params: RestoreMountFileParams): Promise<boolean>;
};
