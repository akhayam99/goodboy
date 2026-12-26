import { DEFAULT_WORKFLOW_RULES, type WorkspaceId } from '@goodboy/types';
import { normalizeWorkspaceProfile } from '../../../shared/utils/normalizeWorkspaceProfile';
import { tauriDatabase } from '../../../shared/lib/db';
import { useAppStore } from '../../../store';
import { addRulesToOpenRuns } from '../../../store/runtime/runGuidance/addRulesToOpenRuns';
import { DEFAULT_RUN_LIMIT_USD } from '../../../store/slices/workflows/runLimit/DEFAULT_RUN_LIMIT_USD';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly text: string;
};

export const saveWorkspaceInstructions = async ({ workspaceId, text }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const before = state.workspaceOverrides[workspaceId]?.workflowRules ?? null;
  const current = before ?? { ...DEFAULT_WORKFLOW_RULES, spendLimitUsd: DEFAULT_RUN_LIMIT_USD };
  await state.patchWorkspaceOverrides({
    workspaceId,
    patch: { workflowRules: { ...current, standingGuidance: text.trim() } },
  });
  const profile = normalizeWorkspaceProfile({
    profile: useAppStore.getState().workspaces.find((entry) => entry.id === workspaceId)?.profile,
  });
  if (profile.workingRules === null) {
    return;
  }
  try {
    await addRulesToOpenRuns({ db: tauriDatabase, workspaceId, rules: profile.workingRules });
    await state.updateWorkspaceProfile({
      workspaceId,
      profile: { ...profile, workingRules: null },
    });
  } catch (error) {
    await state.patchWorkspaceOverrides({ workspaceId, patch: { workflowRules: before } });
    throw error;
  }
};
