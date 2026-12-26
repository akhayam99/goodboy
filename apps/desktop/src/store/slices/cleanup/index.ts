import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { loadCleanup } from './loadCleanup';
import { toggleCleanupItem } from './toggleCleanupItem';

export { cleanupInitialState } from './state';

export const createCleanupSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't clean up",
    load: async () => (await import('./cleanupActions')).createCleanupActions({ set, get }),
  });
  return {
    loadCleanup: loadCleanup({ set, get }),
    runCleanup: later((actions) => actions.runCleanup),
    undoCleanup: later((actions) => actions.undoCleanup),
    toggleCleanupItem: toggleCleanupItem({ set, get }),
    dismissCleanupDone: () => set({ cleanupDone: null }),
  };
};
