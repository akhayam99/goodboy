import { DEFAULT_WORKFLOW_RULES, type WorkspaceId } from '@goodboy/types';
import { workspaceInstructionsOf } from '../../../shared/utils/workspaceInstructionsOf';
import type { AppStore } from '../../../store/store';
import { DEFAULT_RUN_LIMIT_USD } from '../../../store/slices/workflows/runLimit/DEFAULT_RUN_LIMIT_USD';
import type { WorkspaceSettingsWrite } from './snapshot';

type Params = {
  readonly state: Pick<AppStore, 'workspaces' | 'workspaceOverrides'>;
  readonly workspaceId: WorkspaceId;
  readonly write: WorkspaceSettingsWrite;
};

export const withInstructions = ({ state, workspaceId, write }: Params): WorkspaceSettingsWrite => {
  const { workflowRules } = write.overrides;
  if (workflowRules === undefined && write.instructions === null) {
    return write;
  }
  const text = write.instructions ?? workspaceInstructionsOf({ state, workspaceId });
  const rules =
    workflowRules === undefined
      ? (state.workspaceOverrides[workspaceId]?.workflowRules ?? null)
      : workflowRules;
  const base = rules ?? { ...DEFAULT_WORKFLOW_RULES, spendLimitUsd: DEFAULT_RUN_LIMIT_USD };
  const workspace = state.workspaces.find((candidate) => candidate.id === workspaceId);
  const hasOldRules = workspace?.profile?.workingRules != null;
  return {
    ...write,
    overrides: {
      ...write.overrides,
      workflowRules: rules === null && text === '' ? null : { ...base, standingGuidance: text },
    },
    profile: hasOldRules ? { ...write.profile, workingRules: null } : write.profile,
  };
};
