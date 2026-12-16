import { DEFAULT_WORKFLOW_RULES, type WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
};

export const startLimitUsdOf = ({ state, workspaceId }: Params): number | null =>
  (state.workspaceOverrides[workspaceId]?.workflowRules ?? DEFAULT_WORKFLOW_RULES).spendLimitUsd;
