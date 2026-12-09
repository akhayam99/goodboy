import { DEFAULT_WORKFLOW_RULES, type WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { DEFAULT_RUN_LIMIT_USD } from '../../../store/slices/workflows/runLimit/DEFAULT_RUN_LIMIT_USD';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly text: string;
};

export const saveWorkspaceGuidance = async ({ workspaceId, text }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const current = state.workspaceOverrides[workspaceId]?.workflowRules ?? {
    ...DEFAULT_WORKFLOW_RULES,
    spendLimitUsd: DEFAULT_RUN_LIMIT_USD,
  };
  await state.patchWorkspaceOverrides({
    workspaceId,
    patch: { workflowRules: { ...current, standingGuidance: text } },
  });
};
