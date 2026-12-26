import type { MergeReach } from '@goodboy/core/auto';

export const LEVEL_REACH = {
  ask: 'This goal reaches a pull request. If the goal or the workflow asks for a merge, the run asks you first.',
  goal: 'This goal reaches a pull request. It merges only if the Lead reads that in the goal or the workflow.',
  never: 'This goal reaches a pull request. Merging is yours.',
  green: 'This goal reaches a pull request. It merges once reviews and checks pass.',
} as const satisfies Readonly<Record<MergeReach, string>>;
