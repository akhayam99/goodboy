import type { MergeReach } from '@goodboy/core/auto';

type ReachCopy = Readonly<{
  label: string;
  hint: string;
  sentence: string;
}>;

export const MERGE_REACH_COPY = {
  goal: {
    label: 'When the goal or the workflow says so',
    hint: 'A run merges only when your goal or its workflow asks in words.',
    sentence:
      'A pull request merges only when the goal or the workflow says so; otherwise you merge it.',
  },
  never: {
    label: 'Never merge',
    hint: "Even a goal that asks can't merge a pull request.",
    sentence:
      'Nothing merges by itself, even when a goal asks: you merge on the pull request page.',
  },
  green: {
    label: 'Merge when green',
    hint: 'GitHub auto merge, for each pull request a run opens.',
    sentence:
      'Every pull request a run opens on GitHub merges by itself once reviews and checks pass.',
  },
} as const satisfies Readonly<Record<MergeReach, ReachCopy>>;
