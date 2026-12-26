import { DEFAULT_WORKFLOW_RULES, type WorkspaceId } from '@goodboy/types';
import { normalizeWorkspaceProfile } from '../../../shared/utils/normalizeWorkspaceProfile';
import { answerInTime } from '../../../shared/lib/answerInTime';
import { tauriDatabase } from '../../../shared/lib/db';
import { workspaceInstructionsOf } from '../../../shared/utils/workspaceInstructionsOf';
import { useAppStore } from '../../../store';
import { addRulesToOpenRuns } from '../../../store/runtime/runGuidance/addRulesToOpenRuns';
import { DEFAULT_RUN_LIMIT_USD } from '../../../store/slices/workflows/runLimit/DEFAULT_RUN_LIMIT_USD';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly text: string;
  readonly base: string;
};

const READ_LIMIT_MS = 5_000;

export type InstructionsSave = 'saved' | 'changed';

export const saveWorkspaceInstructions = async ({
  workspaceId,
  text,
  base,
}: Params): Promise<InstructionsSave> => {
  const next = text.trim();
  const store = useAppStore.getState();
  await answerInTime({
    promise: Promise.all([
      store.loadWorkspaceOverrides(workspaceId),
      store.loadWorkspaceProfile({ workspaceId }),
    ]),
    ms: READ_LIMIT_MS,
    message: "The saved instructions didn't open, so nothing was changed.",
  });
  const state = useAppStore.getState();
  const stored = workspaceInstructionsOf({ state, workspaceId });
  if (stored !== base && stored !== next) {
    return 'changed';
  }
  const before = state.workspaceOverrides[workspaceId]?.workflowRules ?? null;
  const current = before ?? { ...DEFAULT_WORKFLOW_RULES, spendLimitUsd: DEFAULT_RUN_LIMIT_USD };
  await state.patchWorkspaceOverrides({
    workspaceId,
    patch: { workflowRules: { ...current, standingGuidance: next } },
  });
  const profile = normalizeWorkspaceProfile({
    profile: useAppStore.getState().workspaces.find((entry) => entry.id === workspaceId)?.profile,
  });
  if (profile.workingRules === null) {
    return 'saved';
  }
  try {
    await addRulesToOpenRuns({ db: tauriDatabase, workspaceId, rules: profile.workingRules });
    await state.updateWorkspaceProfile({
      workspaceId,
      profile: { ...profile, workingRules: null },
    });
    return 'saved';
  } catch (error) {
    await state.patchWorkspaceOverrides({ workspaceId, patch: { workflowRules: before } });
    throw error;
  }
};
