import { useMemo } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useMergeReachSetting } from '../../../../../shared/hooks/useMergeReachSetting';
import { usePullRequestFromSetting } from '../../../../../shared/hooks/usePullRequestFromSetting';
import { useStopsLevel } from '../../../../../features/workflows/hooks/useStopsLevel';
import { useWorkflowRules } from '../../../../../features/workflows/hooks/useWorkflowRules';
import { rulesRowsOf, type RuleRow } from '../rulesRowsOf';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const useOverviewRules = ({ workspaceId }: Params): ReadonlyArray<RuleRow> => {
  const { stops } = useStopsLevel({ workspaceId });
  const { rules } = useWorkflowRules({ workspaceId });
  const pullRequestFrom = usePullRequestFromSetting({ workspaceId });
  const merging = useMergeReachSetting({ workspaceId });
  const level = stops.kind === 'same' ? stops.level : stops.lead;
  return useMemo(
    () =>
      rulesRowsOf({
        level,
        pullRequestFrom,
        merging,
        spendLimitUsd: rules.spendLimitUsd,
        spendLimitMode: rules.spendLimitMode,
      }),
    [level, merging, pullRequestFrom, rules.spendLimitMode, rules.spendLimitUsd],
  );
};
