import type { SliceDeps } from '../../slice-types';
import { loadCleanup } from './loadCleanup';
import { runCleanup } from './runCleanup';
import { toggleCleanupItem } from './toggleCleanupItem';
import { undoCleanup } from './undoCleanup';

export { cleanupInitialState } from './state';

export const createCleanupSlice = ({ set, get }: SliceDeps) => {
  return {
    loadCleanup: loadCleanup({ set, get }),
    runCleanup: runCleanup({ set, get }),
    undoCleanup: undoCleanup({ set, get }),
    toggleCleanupItem: toggleCleanupItem({ set, get }),
    dismissCleanupDone: () => set({ cleanupDone: null }),
  };
};
