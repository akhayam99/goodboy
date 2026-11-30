import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store';
import { DEFAULT_RUN_LIMIT_USD } from './DEFAULT_RUN_LIMIT_USD';
import { workspaceRulesFor } from './workspaceRulesFor';
import { runLimitOf } from './runLimitOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceOverrides'>;
  readonly workspaceId: WorkspaceId;
};

export const runDefaultLimitOf = ({ state, workspaceId }: Params): number | null => {
  if (state.workspaceOverrides?.[workspaceId]?.workflowRules == null) {
    return DEFAULT_RUN_LIMIT_USD;
  }
  return runLimitOf({
    rules: workspaceRulesFor({ state, workspaceId }),
    spendLimitUsd: undefined,
    limitSource: undefined,
  }).usd;
};
