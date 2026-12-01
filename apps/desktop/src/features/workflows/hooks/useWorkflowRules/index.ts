import { useCallback, useState } from 'react';
import { DEFAULT_WORKFLOW_RULES, type WorkflowRules, type WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { DEFAULT_RUN_LIMIT_USD } from '../../../../store/slices/workflows/runLimit/DEFAULT_RUN_LIMIT_USD';

type Params = {
  readonly workspaceId: WorkspaceId;
};

const UNTOUCHED_RULES: WorkflowRules = {
  ...DEFAULT_WORKFLOW_RULES,
  spendLimitUsd: DEFAULT_RUN_LIMIT_USD,
};

export type WorkflowRulesSaveState = 'idle' | 'saving' | 'saved' | 'failed';

export const useWorkflowRules = ({ workspaceId }: Params) => {
  const stored = useAppStore(
    (state) => state.workspaceOverrides[workspaceId]?.workflowRules ?? null,
  );
  const patchWorkspaceOverrides = useAppStore((state) => state.patchWorkspaceOverrides);
  const [saveState, setSaveState] = useState<WorkflowRulesSaveState>('idle');
  const rules = stored ?? UNTOUCHED_RULES;
  const patch = useCallback(
    async (next: Partial<WorkflowRules>): Promise<void> => {
      const current =
        useAppStore.getState().workspaceOverrides[workspaceId]?.workflowRules ?? UNTOUCHED_RULES;
      setSaveState('saving');
      try {
        await patchWorkspaceOverrides({
          workspaceId,
          patch: { workflowRules: { ...current, ...next } },
        });
        setSaveState('saved');
      } catch (error) {
        setSaveState('failed');
        throw error;
      }
    },
    [patchWorkspaceOverrides, workspaceId],
  );
  return { rules, isDefault: stored === null, saveState, patch };
};
