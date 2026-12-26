import { useEffect, useMemo } from 'react';
import { REVIEW_SOURCE_CAPABILITIES } from '@goodboy/core/review-source';
import type { MountId, PullRequestHost, PullRequestState, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { conversationCommentsOf } from '../../../../store/slices/pull-request-view/conversation/conversationCommentsOf';
import { conversationOf } from '../../../../store/slices/pull-request-view/conversation/conversationOf';
import { conversationReadKeyOf } from '../../../../store/slices/pull-request-view/conversation/conversationReadKeyOf';
import { newCommentIdsOf } from '../../../../store/slices/pull-request-view/conversation/newCommentIdsOf';
import { viewerLoginOf } from '../../../../store/slices/pull-request-view/conversation/viewerLoginOf';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
  readonly pr: Pick<PullRequestState, 'number' | 'updatedAt'> | null;
  readonly host: PullRequestHost;
};

export const useRequestConversation = ({ sessionId, mountId, pr, host }: Params): number => {
  const prNumber = pr?.number ?? null;
  const updatedAt = pr?.updatedAt ?? null;
  const isDue =
    mountId !== null && prNumber !== null && REVIEW_SOURCE_CAPABILITIES[host].canComment;
  const loadConversation = useAppStore((state) => state.loadConversation);
  const loadThreadReads = useAppStore((state) => state.loadThreadReads);
  const isReadsLoaded = useAppStore((state) => state.sessionThreadReads[sessionId] !== undefined);
  const conversation = useAppStore((state) => conversationOf({ state, mountId, prNumber }));
  const readAt = useAppStore((state) =>
    mountId === null || prNumber === null
      ? null
      : (state.sessionThreadReads[sessionId]?.[conversationReadKeyOf({ mountId, prNumber })] ??
        null),
  );
  const viewer = useAppStore((state) =>
    mountId === null ? null : viewerLoginOf({ state, sessionId, mountId }),
  );
  useEffect(() => {
    if (isDue) {
      void loadConversation({ sessionId, mountId, prNumber });
    }
  }, [isDue, loadConversation, mountId, prNumber, sessionId, updatedAt]);
  useEffect(() => {
    if (isDue && !isReadsLoaded) {
      void loadThreadReads({ sessionId });
    }
  }, [isDue, isReadsLoaded, loadThreadReads, sessionId]);
  const { comments, sent } = conversation;
  return useMemo(
    () =>
      newCommentIdsOf({
        comments: conversationCommentsOf({ conversation: { comments, sent } }),
        readAt,
        viewer,
      }).length,
    [comments, readAt, sent, viewer],
  );
};
