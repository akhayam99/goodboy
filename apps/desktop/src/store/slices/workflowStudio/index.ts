import { clearWorkflowStudioDraft } from './clearWorkflowStudioDraft';
import { consumeWorkflowGeneration } from './consumeWorkflowGeneration';
import { loadWorkflowRunHistory } from './loadWorkflowRunHistory';
import { setWorkflowStudioDraft } from './setWorkflowStudioDraft';
import { setWorkflowStudioFocus, setWorkflowStudioView } from './setWorkflowStudioFocus';
import { undoWorkflowGeneration } from './undoWorkflowGeneration';
import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';

export const createWorkflowStudioSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't change the workflow",
    load: async () =>
      (await import('./workflowDraftActions')).createWorkflowDraftActions({ set, get }),
  });
  return {
    setWorkflowStudioDraft: setWorkflowStudioDraft(set),
    clearWorkflowStudioDraft: clearWorkflowStudioDraft(set),
    setWorkflowStudioFocus: setWorkflowStudioFocus(set),
    setWorkflowStudioView: setWorkflowStudioView(set),
    startWorkflowGeneration: later((actions) => actions.startWorkflowGeneration),
    consumeWorkflowGeneration: consumeWorkflowGeneration(set),
    undoWorkflowGeneration: undoWorkflowGeneration(get),
    restoreWorkflowSnapshot: later((actions) => actions.restoreWorkflowSnapshot),
    loadWorkflowRunHistory: loadWorkflowRunHistory(set, get),
  };
};
