import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { NO_COMMIT_DRAFT } from './state';
import type { FolderWritesSlice } from './types';

export const createFolderWritesSlice = ({ set, get }: SliceDeps): FolderWritesSlice => {
  const later = onDemandActions({
    get,
    title: "Couldn't write in this folder",
    load: async () => (await import('./folderWriteActions')).createFolderWriteActions({ set, get }),
  });
  return {
    openCommitPanel: ({ mountId }) => {
      if (get().commitPanelMountId !== mountId) {
        set({ commitPanelMountId: mountId, commitDraft: NO_COMMIT_DRAFT });
      }
    },
    closeCommitPanel: () => set({ commitPanelMountId: null, commitDraft: NO_COMMIT_DRAFT }),
    amendCommitDraft: ({ ...patch }) =>
      set((state) => ({ commitDraft: { ...state.commitDraft, ...patch } })),
    commitMountFiles: later((actions) => actions.commitMountFiles),
    fixCommitWithAgent: later((actions) => actions.fixCommitWithAgent),
    restoreMountFile: later((actions) => actions.restoreMountFile),
  };
};
