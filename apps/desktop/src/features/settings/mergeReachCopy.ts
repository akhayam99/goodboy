import type { MergeReach } from '@goodboy/core/auto';

type ReachCopy = Readonly<{
  label: string;
  hint: string;
}>;

export const MERGE_REACH_COPY = {
  goal: {
    label: 'When the goal says so',
    hint: 'Only when your goal or its workflow asks in words.',
  },
  never: {
    label: 'Never',
    hint: "Even a goal that asks can't merge a pull request.",
  },
  green: {
    label: 'When checks pass',
    hint: 'On GitHub only, for each pull request a run opens.',
  },
} as const satisfies Readonly<Record<MergeReach, ReachCopy>>;
