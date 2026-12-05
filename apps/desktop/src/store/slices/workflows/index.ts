import { advanceClusterImplementation } from './clusterImplementation';
import { copyWorkflowsFromWorkspaces } from './copyWorkflowsFromWorkspaces';
import { deleteStepDef } from './deleteStepDef';
import { deleteWorkflow } from './deleteWorkflow';
import { loadPhaseRunsForSession } from './loadPhaseRunsForSession';
import { loadPhaseTemplates } from './loadPhaseTemplates';
import { loadStepLibrary } from './loadStepLibrary';
import { resetWorkflows } from './resetWorkflows';
import { savePhaseTemplate } from './savePhaseTemplate';
import { saveStepDef } from './saveStepDef';
import { setWorkflowRunSpendLimit } from './setWorkflowRunSpendLimit';
import { advanceScoutTree, joinFanOutParent } from './scoutTree';
import type { SliceDeps } from '../../slice-types';

export const createWorkflowsSlice = ({ set, get }: SliceDeps) => {
  return {
    loadPhaseTemplates: loadPhaseTemplates(set),
    copyWorkflowsFromWorkspaces: copyWorkflowsFromWorkspaces({ set }),
    savePhaseTemplate: savePhaseTemplate(set),
    deleteWorkflow: deleteWorkflow(set, get),
    loadStepLibrary: loadStepLibrary(set),
    saveStepDef: saveStepDef(set),
    deleteStepDef: deleteStepDef(set),
    resetWorkflows: resetWorkflows({ get }),
    setWorkflowRunSpendLimit: setWorkflowRunSpendLimit(set, get),
    loadPhaseRunsForSession: loadPhaseRunsForSession(set),
    advanceClusterImplementation: advanceClusterImplementation(set, get),
    advanceScoutTree: advanceScoutTree(set, get),
    joinFanOutParent: joinFanOutParent(set, get),
  };
};
