import { NAMES } from '../../shared/utils/names';
import type { MergeReach } from '@goodboy/core/auto';

type ReachCopy = Readonly<{
  label: string;
  hint: string;
}>;

export const MERGE_REACH_COPY = {
  ask: {
    label: 'Ask in the chat',
    hint: 'When your goal or workflow asks for a merge.',
  },
  goal: {
    label: 'When the goal or the workflow says so',
    hint: 'The Lead reads your goal or its workflow and decides.',
  },
  never: {
    label: 'Never merge',
    hint: "Even a goal that asks can't merge a pull request.",
  },
  green: {
    label: NAMES.mergeWhenGreen,
    hint: 'GitHub auto-merge, for each pull request a run opens.',
  },
} as const satisfies Readonly<Record<MergeReach, ReachCopy>>;
