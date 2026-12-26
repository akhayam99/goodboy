import type { MountId } from '@goodboy/types';

export type RestoredFile = {
  readonly path: string;
  readonly base: string;
  readonly content: string | null;
};

export type CommitDraft = {
  readonly message: string | null;
  readonly knownPaths: ReadonlyArray<string> | null;
  readonly unticked: ReadonlyArray<string>;
  readonly late: ReadonlyArray<string>;
};

export const NO_COMMIT_DRAFT: CommitDraft = {
  message: null,
  knownPaths: null,
  unticked: [],
  late: [],
};

export type FolderWritesState = {
  readonly commitDraft: CommitDraft;
  readonly commitPanelMountId: MountId | null;
  readonly mountRestoredFiles: Readonly<Record<MountId, ReadonlyArray<RestoredFile>>>;
};

export const folderWritesInitialState: FolderWritesState = {
  commitDraft: NO_COMMIT_DRAFT,
  commitPanelMountId: null,
  mountRestoredFiles: {},
};
