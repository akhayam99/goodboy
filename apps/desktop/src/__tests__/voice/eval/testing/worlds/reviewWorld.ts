import type { WorldBuilder } from './caseWorld';
import { reviewCommentWorld } from './reviewCommentWorld';
import { reviewPullRequestWorld } from './reviewPullRequestWorld';
import { reviewQuestionWorld } from './reviewQuestionWorld';
import { reviewSessionWorld } from './reviewSessionWorld';

const BY_AREA: Readonly<Record<string, WorldBuilder>> = {
  reviewComment: reviewCommentWorld,
  review: reviewSessionWorld,
  writeReview: reviewSessionWorld,
  pullRequest: reviewPullRequestWorld,
  question: reviewQuestionWorld,
};

export const reviewWorld: WorldBuilder = (params) => {
  const area = params.commandId.split('.')[0] ?? '';
  return BY_AREA[area]?.(params) ?? null;
};
