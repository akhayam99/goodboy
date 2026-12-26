import { isRecord } from '@goodboy/types/helpers';
import type { PrMergeMethod } from '@goodboy/types';

export const MERGE_REACH_VALUES = ['ask', 'goal', 'never', 'green'] as const;

export type MergeReach = (typeof MERGE_REACH_VALUES)[number];

export const MERGE_REACH_METHODS = [
  'squash',
  'merge',
  'rebase',
] as const satisfies ReadonlyArray<PrMergeMethod>;

export type MergeReachSetting = Readonly<{
  merging: MergeReach;
  method: PrMergeMethod;
}>;

export const DEFAULT_MERGE_REACH: MergeReachSetting = { merging: 'ask', method: 'squash' };

export const FAIL_CLOSED_MERGE_REACH: MergeReachSetting = { merging: 'never', method: 'squash' };

type RawParams = {
  readonly raw: string | null;
};

const mergeValueOf = ({ raw }: RawParams): unknown => {
  if (raw === null || raw === '') {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const parseMergeReach = ({ raw }: RawParams): MergeReachSetting => {
  const value = mergeValueOf({ raw });
  if (!isRecord(value)) {
    return DEFAULT_MERGE_REACH;
  }
  const merging = MERGE_REACH_VALUES.find((candidate) => candidate === value['merging']);
  const method = MERGE_REACH_METHODS.find((candidate) => candidate === value['method']);
  return {
    merging: merging ?? DEFAULT_MERGE_REACH.merging,
    method: method ?? DEFAULT_MERGE_REACH.method,
  };
};

export type RunMergeChoice = 'on' | 'ask' | 'off';

type MergeChoiceParams = {
  readonly merging: MergeReach;
  readonly isMergeAsked: boolean;
};

export const runMergeChoiceOf = ({ merging, isMergeAsked }: MergeChoiceParams): RunMergeChoice => {
  switch (merging) {
    case 'green':
      return 'on';
    case 'goal':
      return isMergeAsked ? 'on' : 'off';
    case 'ask':
      return isMergeAsked ? 'ask' : 'off';
    case 'never':
      return 'off';
    default: {
      const exhaustive: never = merging;
      return exhaustive;
    }
  }
};
