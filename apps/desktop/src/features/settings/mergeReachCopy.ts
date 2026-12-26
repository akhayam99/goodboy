import type { MergeReach } from '@goodboy/core/auto';

type ReachCopy = Readonly<{
  label: string;
  hint: string;
}>;

export const MERGE_REACH_COPY = {
  goal: {
    label: 'When the goal or the workflow says so',
    hint: 'The Lead reads your goal or workflow and decides on GitHub auto merge.',
  },
  never: {
    label: 'Never merge',
    hint: 'Even a goal that asks never turns on auto merge.',
  },
  green: {
    label: 'Merge when green',
    hint: 'GitHub auto merge, for each pull request a run opens.',
  },
} as const satisfies Readonly<Record<MergeReach, ReachCopy>>;
