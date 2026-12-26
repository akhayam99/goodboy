import type { ActionEnv } from '../types';
import { takeBackAcceptedFix } from '../../resolve/takeBackAcceptedFix';
import type { ReviewCommentFacts } from './reviewComment';

type Params = {
  readonly facts: ReviewCommentFacts;
  readonly env: ActionEnv;
};

export const undoReviewComment = async ({ facts, env }: Params): Promise<void> => {
  const state = env.getState();
  if (facts.approval === 'accepted') {
    await takeBackAcceptedFix({
      state,
      sessionId: facts.sessionId,
      threadId: facts.threadId,
      itemId: facts.itemId,
      revision: facts.revision,
    });
    return;
  }
  await state.takeUpResolveQueueItem({ sessionId: facts.sessionId, itemId: facts.itemId });
};
