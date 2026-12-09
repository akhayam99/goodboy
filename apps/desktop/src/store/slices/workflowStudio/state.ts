import type { WorkflowStudioState } from './types';

export const workflowStudioInitialState: WorkflowStudioState = {
  workflowStudioDrafts: {},
  workflowGenerations: {},
  workflowStudioFocus: null,
  workflowStudioView: 'workflows',
  everyRunFocusRow: null,
  workflowRunHistory: {},
};
