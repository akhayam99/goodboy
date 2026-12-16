import type { Workflow, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly workflowId: string;
};

export const presetOf = ({ state, workspaceId, workflowId }: Params): Workflow | null =>
  (state.phaseTemplates[workspaceId] ?? []).find(
    (workflow) => workflow.isPreset === true && workflow.id === workflowId,
  ) ?? null;
