import { useMemo } from 'react';
import { REVIEW_SOURCE_LABEL } from '@goodboy/core/review-source';
import type { Agent, DiffComment, PrComment, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { activeReviewSourceOf } from '../../../../store/slices/review-source/activeReviewSource';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import { commentRunHeadsOf } from '../../../resolve/commentRunHeadsOf';
import { agentThreadIds } from '../../../session/agentThreadIds';
import { CommentRunQuote, type CommentRunQuoteItem } from '../../chat/CommentRunQuote';

type Params = {
  readonly sessionId: SessionId;
  readonly agent: Agent;
};

const NO_NOTES: ReadonlyArray<DiffComment> = [];

const NO_COMMENTS: ReadonlyArray<PrComment> = [];

export const useCommentRunQuote = ({ sessionId, agent }: Params): TranscriptInsertion | null => {
  const notes = useAppStore((state) => state.diffComments[sessionId] ?? NO_NOTES);
  const comments = useAppStore((state) => {
    const loaded = activeReviewSourceOf({ state, sessionId })?.comments ?? NO_COMMENTS;
    return loaded.length === 0 ? NO_COMMENTS : loaded;
  });
  const hostKind = useAppStore(
    (state) => activeReviewSourceOf({ state, sessionId })?.kind ?? 'github',
  );
  const isCommentRun = agent.sourceKind === 'comment_run';

  return useMemo((): TranscriptInsertion | null => {
    if (!isCommentRun) {
      return null;
    }
    const items = commentRunHeadsOf({ threadIds: agentThreadIds(agent), notes, comments }).flatMap(
      ({ threadId, isNote, head }): ReadonlyArray<CommentRunQuoteItem> =>
        head === null ? [] : [{ threadId, isNote, head }],
    );
    if (items.length === 0) {
      return null;
    }
    return {
      key: `comment-run-quote-${agent.id}`,
      beforeMs: 0,
      node: (
        <CommentRunQuote
          agentId={agent.id}
          items={items}
          hostLabel={REVIEW_SOURCE_LABEL[hostKind]}
        />
      ),
    };
  }, [agent, comments, hostKind, isCommentRun, notes]);
};
