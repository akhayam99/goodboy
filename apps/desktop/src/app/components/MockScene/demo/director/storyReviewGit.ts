import type { WorktreeStatus } from '@goodboy/types';
import { STORY_BRANCH } from '../../scenes/story/storyBranch';
import type { StoryBranchPhase } from '../../scenes/story/storyBranchPhase';
import { storyStatusOf } from '../../scenes/story/storyStatusOf';

const REVIEWED_HEAD = 'a41c9e2b7d3';
const FIXED_HEAD = 'c7d20f4e915';

type StatusParams = {
  readonly phase: StoryBranchPhase;
};

export const storyReviewStatusOf = ({ phase }: StatusParams): WorktreeStatus => ({
  ...storyStatusOf({
    branch: STORY_BRANCH,
    head: phase === 'asked' ? REVIEWED_HEAD : FIXED_HEAD,
  }),
  headSubject: 'Return the original credit for a repeated webhook',
  upstreamDistance: { kind: 'known', ahead: phase === 'fixed' ? 1 : 0, behind: 0 },
  mainDistance: { kind: 'known', ahead: phase === 'asked' ? 3 : 4, behind: 0 },
});
