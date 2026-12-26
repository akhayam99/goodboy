import type { SliceDeps } from '../../slice-types';
import { commitMountFiles } from './commitMountFiles';
import { fixCommitWithAgent } from './fixCommitWithAgent';
import { restoreMountFile } from './restoreMountFile';
import { NO_COMMIT_DRAFT } from './state';
import type { FolderWritesSlice } from './types';

export const createFolderWritesSlice = ({ set, get }: SliceDeps): FolderWritesSlice => ({
  openCommitPanel: ({ mountId }) => {
    if (get().commitPanelMountId !== mountId) {
      set({ commitPanelMountId: mountId, commitDraft: NO_COMMIT_DRAFT });
    }
  },
  closeCommitPanel: () => set({ commitPanelMountId: null, commitDraft: NO_COMMIT_DRAFT }),
  amendCommitDraft: ({ ...patch }) =>
    set((state) => ({ commitDraft: { ...state.commitDraft, ...patch } })),
  commitMountFiles: ({ ...params }) => commitMountFiles({ set, get, ...params }),
  fixCommitWithAgent: ({ ...params }) => fixCommitWithAgent({ get, ...params }),
  restoreMountFile: ({ ...params }) => restoreMountFile({ set, get, ...params }),
});
