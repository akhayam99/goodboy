import type { SliceDeps } from '../../slice-types';
import { commitMountFiles } from './commitMountFiles';
import { fixCommitWithAgent } from './fixCommitWithAgent';
import { restoreMountFile } from './restoreMountFile';
import { folderWritesInitialState } from './state';
import type { FolderWritesSlice } from './types';

export const createFolderWritesSlice = ({ set, get }: SliceDeps): FolderWritesSlice => ({
  ...folderWritesInitialState,
  openCommitPanel: ({ mountId }) => set({ commitPanelMountId: mountId }),
  closeCommitPanel: () => set({ commitPanelMountId: null }),
  commitMountFiles: ({ ...params }) => commitMountFiles({ set, get, ...params }),
  fixCommitWithAgent: ({ ...params }) => fixCommitWithAgent({ get, ...params }),
  restoreMountFile: ({ ...params }) => restoreMountFile({ set, get, ...params }),
});
export { folderWritesInitialState } from './state';
