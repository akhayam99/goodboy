export type StoryBranchPhase = 'asked' | 'fixed' | 'pushed' | 'armed' | 'merged' | 'clean';

export const STORY_BRANCH_PHASES: ReadonlyArray<StoryBranchPhase> = [
  'asked',
  'fixed',
  'pushed',
  'armed',
  'merged',
  'clean',
];
