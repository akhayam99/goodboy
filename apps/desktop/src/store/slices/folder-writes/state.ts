import type { MountId } from '@goodboy/types';

export type RestoredFile = {
  readonly path: string;
  readonly base: string;
  readonly content: string | null;
};

export type FolderWritesState = {
  readonly commitPanelMountId: MountId | null;
  readonly mountRestoredFiles: Readonly<Record<MountId, ReadonlyArray<RestoredFile>>>;
};

export const folderWritesInitialState: FolderWritesState = {
  commitPanelMountId: null,
  mountRestoredFiles: {},
};
