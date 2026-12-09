import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { discardSavedProjectModels } from './discardSavedProjectModels';
import { loadSavedProjectModels } from './loadSavedProjectModels';
import { savedProjectModelsInitialState } from './state';
import type { SavedProjectModelsSlice } from './types';
import type { SliceDeps } from '../../slice-types';

export const createSavedProjectModelsSlice = ({ set }: SliceDeps): SavedProjectModelsSlice => {
  const latest = createLatestOnly();
  return {
    ...savedProjectModelsInitialState,
    loadSavedProjectModels: loadSavedProjectModels({ set, latest }),
    discardSavedProjectModels: discardSavedProjectModels({ set, latest }),
  };
};
