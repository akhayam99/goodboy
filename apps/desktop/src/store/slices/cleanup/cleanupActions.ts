import type { SliceDeps } from '../../slice-types';
import { runCleanup } from './runCleanup';
import { undoCleanup } from './undoCleanup';

export const createCleanupActions = ({ set, get }: SliceDeps) => ({
  runCleanup: runCleanup({ set, get }),
  undoCleanup: undoCleanup({ set, get }),
});
