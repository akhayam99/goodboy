import { changeWorktreePlace } from './changeWorktreePlace';
import { deleteStorageArtifacts } from './deleteStorageArtifacts';
import { forgetAwayFolder } from './forgetAwayFolder';
import { loadStorage } from './loadStorage';
import { measureStorageSizes } from './measureStorageSizes';
import { removeStorageFolders } from './removeStorageFolders';
import { undoStorageRemoval } from './undoStorageRemoval';
import type { SliceDeps } from '../../slice-types';

export const createStorageActions = ({ set, get }: SliceDeps) => ({
  changeWorktreePlace: changeWorktreePlace({ get }),
  deleteStorageArtifacts: deleteStorageArtifacts(set, get),
  forgetAwayFolder: forgetAwayFolder({ set, get }),
  loadStorage: loadStorage(set, get),
  measureStorageSizes: measureStorageSizes(set, get),
  removeStorageFolders: removeStorageFolders(set, get),
  undoStorageRemoval: undoStorageRemoval({ set, get }),
});
