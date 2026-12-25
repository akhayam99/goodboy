import type { MergeReach } from '@goodboy/core/auto';

export const LEVEL_REACH = {
  goal: 'This goal reaches a pull request. It merges only if the Lead reads that in the goal or the workflow.',
  never: 'This goal reaches a pull request. Merging is yours.',
  green: 'This goal reaches a pull request. It merges once reviews and checks pass.',
} as const satisfies Readonly<Record<MergeReach, string>>;
