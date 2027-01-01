import { checkStorageNudge } from './checkStorageNudge';
import { keepStorageArtifact } from './keepStorageArtifact';
import { keepStorageFolder } from './keepStorageFolder';
import { loadStorageArtifacts } from './loadStorageArtifacts';
import { cancelOtherTools, loadOtherTools } from './loadOtherTools';
import { markStorageArtifactOpened } from './markStorageArtifactOpened';
import { pruneArchivedTranscripts } from './pruneArchivedTranscripts';
import { scanStorageRepository } from './scanStorageRepository';
import type { StorageFocus, StorageScope } from './types';
import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';

export const createStorageSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't open Storage",
    load: async () => (await import('./storageActions')).createStorageActions({ set, get }),
  });
  return {
    changeWorktreePlace: later((actions) => actions.changeWorktreePlace),
    forgetAwayFolder: later((actions) => actions.forgetAwayFolder),
    loadStorage: later((actions) => actions.loadStorage),
    loadStorageArtifacts: loadStorageArtifacts(set, get),
    measureStorageSizes: later((actions) => actions.measureStorageSizes),
    pruneArchivedTranscripts: pruneArchivedTranscripts(set, get),
    removeStorageFolders: later((actions) => actions.removeStorageFolders),
    undoStorageRemoval: later((actions) => actions.undoStorageRemoval),
    keepStorageFolder: keepStorageFolder(set, get),
    keepStorageArtifact: keepStorageArtifact(set, get),
    deleteStorageArtifacts: later((actions) => actions.deleteStorageArtifacts),
    markStorageArtifactOpened: markStorageArtifactOpened({ set, get }),
    scanStorageRepository: scanStorageRepository(set, get),
    checkStorageNudge: checkStorageNudge(set, get),
    loadOtherTools: loadOtherTools(set, get),
    cancelOtherTools: cancelOtherTools(),
    focusStorage: (focus: StorageFocus | null) => set({ storageFocus: focus }),
    setStorageScope: (scope: StorageScope) => set({ storageScope: scope }),
    dismissStorageOutcome: () => set({ storageOutcome: null }),
  };
};
