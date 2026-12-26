import type { SliceDeps } from '../../slice-types';
import { restoreWorkflowSnapshot } from './restoreWorkflowSnapshot';
import { startWorkflowGeneration } from './startWorkflowGeneration';

export const createWorkflowDraftActions = ({ set, get }: SliceDeps) => ({
  restoreWorkflowSnapshot: restoreWorkflowSnapshot(set, get),
  startWorkflowGeneration: startWorkflowGeneration(set, get),
});
