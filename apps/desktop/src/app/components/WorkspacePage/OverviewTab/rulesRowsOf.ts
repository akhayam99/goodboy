import type { AutoLevel, MergeReach, PullRequestFrom } from '@goodboy/core/auto';
import type { WorkflowSpendLimitMode } from '@goodboy/types';
import { formatUsd } from '@goodboy/ui';
import { LEVEL_COPY } from '../../../../features/auto/level/levelCopy';
import { MERGE_REACH_COPY } from '../../../../features/settings/mergeReachCopy';

export type RuleRow = {
  readonly label: string;
  readonly value: string;
};

type Params = {
  readonly level: AutoLevel;
  readonly pullRequestFrom: PullRequestFrom;
  readonly merging: MergeReach;
  readonly spendLimitUsd: number | null;
  readonly spendLimitMode: WorkflowSpendLimitMode;
};

type PullRequestParams = {
  readonly from: PullRequestFrom;
};

type LimitParams = {
  readonly usd: number | null;
  readonly mode: WorkflowSpendLimitMode;
};

const pullRequestValueOf = ({ from }: PullRequestParams): string =>
  from === 'never' ? 'Asks you first' : `Opens them by itself from level ${from}`;

const limitValueOf = ({ usd, mode }: LimitParams): string => {
  if (usd === null) {
    return 'No limit for each new run';
  }
  return `${formatUsd(usd)} for each new run, then ${mode === 'pause' ? 'pauses' : 'warns'}`;
};

export const rulesRowsOf = ({
  level,
  pullRequestFrom,
  merging,
  spendLimitUsd,
  spendLimitMode,
}: Params): ReadonlyArray<RuleRow> => [
  { label: 'Level', value: `${level} · ${LEVEL_COPY[level].name}` },
  { label: 'Pull requests', value: pullRequestValueOf({ from: pullRequestFrom }) },
  { label: 'Merging', value: MERGE_REACH_COPY[merging].label },
  { label: 'Limit', value: limitValueOf({ usd: spendLimitUsd, mode: spendLimitMode }) },
];
