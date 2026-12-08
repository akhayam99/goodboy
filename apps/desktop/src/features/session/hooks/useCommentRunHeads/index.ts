import { useMemo } from 'react';
import type { Agent, DiffComment, PrComment, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { activeReviewSourceOf } from '../../../../store/slices/review-source/activeReviewSource';
import { commentRunHeadsOf, type CommentRunHead } from '../../../resolve/commentRunHeadsOf';
import { agentThreadIds } from '../../agentThreadIds';

type Params = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
};

const NO_NOTES: ReadonlyArray<DiffComment> = [];

const NO_COMMENTS: ReadonlyArray<PrComment> = [];

const NO_HEADS: ReadonlyArray<CommentRunHead> = [];

export const useCommentRunHeads = ({ sessionId, agent }: Params): ReadonlyArray<CommentRunHead> => {
  const notes = useAppStore((state) => state.diffComments[sessionId] ?? NO_NOTES);
  const comments = useAppStore((state) => {
    const loaded = activeReviewSourceOf({ state, sessionId })?.comments ?? NO_COMMENTS;
    return loaded.length === 0 ? NO_COMMENTS : loaded;
  });
  const isCommentRun = agent.sourceKind === 'comment_run';
  return useMemo(
    () =>
      isCommentRun
        ? commentRunHeadsOf({ threadIds: agentThreadIds(agent), notes, comments })
        : NO_HEADS,
    [agent, comments, isCommentRun, notes],
  );
};
