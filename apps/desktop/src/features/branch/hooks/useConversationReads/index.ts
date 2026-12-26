import { useEffect, useMemo, useRef } from 'react';
import type { PullRequestComment } from '@goodboy/core/review-source';
import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { conversationReadKeyOf } from '../../../../store/slices/pull-request-view/conversation/conversationReadKeyOf';
import { newCommentIdsOf } from '../../../../store/slices/pull-request-view/conversation/newCommentIdsOf';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly prNumber: number;
  readonly comments: ReadonlyArray<PullRequestComment> | null;
  readonly viewer: string | null;
};

type Visit = {
  readonly key: string;
  readonly readAt: number | null;
};

const NONE: ReadonlyArray<PullRequestComment> = [];

export const useConversationReads = ({
  sessionId,
  mountId,
  prNumber,
  comments,
  viewer,
}: Params): ReadonlySet<string> => {
  const key = conversationReadKeyOf({ mountId, prNumber });
  const reads = useAppStore((state) => state.sessionThreadReads[sessionId]);
  const markThreadsRead = useAppStore((state) => state.markThreadsRead);
  const visit = useRef<Visit | null>(null);
  if (reads !== undefined && visit.current?.key !== key) {
    visit.current = { key, readAt: reads[key] ?? null };
  }
  const isRead = reads !== undefined;
  const readAt = reads?.[key] ?? null;
  const newest = comments?.reduce(
    (last, { createdAt }) => Math.max(last, Date.parse(createdAt)),
    0,
  );
  useEffect(() => {
    if (!isRead || newest === undefined) {
      return;
    }
    const seenAt = readAt === null && newest === 0 ? Date.now() : newest;
    if (seenAt > (readAt ?? 0)) {
      void markThreadsRead({ sessionId, marks: [{ threadId: key, readAt: seenAt }] });
    }
  }, [isRead, key, markThreadsRead, newest, readAt, sessionId]);
  const before = visit.current?.key === key ? visit.current.readAt : null;
  return useMemo(
    () => new Set(newCommentIdsOf({ comments: comments ?? NONE, readAt: before, viewer })),
    [before, comments, viewer],
  );
};
