import type { AppStore } from '../../../../store/store';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const workflowEntries = ({ state }: Params): ReadonlyArray<IndexEntry> => {
  const workspaceId = state.currentWorkspaceId;
  const workflows = workspaceId === null ? [] : (state.phaseTemplates[workspaceId] ?? []);
  return workflows.map((workflow): IndexEntry => ({
    value: workflow.id,
    label: workflow.name,
    secondary: workflow.description.length > 0 ? [workflow.description] : [],
    detail: null,
    sessionId: null,
    projectId: null,
    activityAt: 0,
  }));
};
