import { DEFAULT_WORKFLOW_RULES, type WorkspaceId } from '@goodboy/types';
import type { AppState } from '../../store/types';
import { joinInstructions } from './joinInstructions';

type Params = {
  readonly state: Pick<AppState, 'workspaceOverrides' | 'workspaces'>;
  readonly workspaceId: WorkspaceId;
};

export const workspaceInstructionsOf = ({ state, workspaceId }: Params): string =>
  joinInstructions({
    guidance:
      state.workspaceOverrides?.[workspaceId]?.workflowRules?.standingGuidance ??
      DEFAULT_WORKFLOW_RULES.standingGuidance,
    workingRules:
      state.workspaces?.find((workspace) => workspace.id === workspaceId)?.profile?.workingRules ??
      null,
  });
