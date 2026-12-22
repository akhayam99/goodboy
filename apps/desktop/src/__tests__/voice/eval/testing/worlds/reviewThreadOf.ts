import {
  brandId,
  type AgentId,
  type PrComment,
  type ResolveAttempt,
  type ResolveQueueItemWithThread,
  type SessionId,
} from '@goodboy/types';
import { NEEDS_RUN_REASON } from '../../../../../features/resolve/needsRunReason';
import { REVIEW_THREAD_SHAPES, type ReviewThreadKind } from './reviewThreadKinds';
import type { ReviewTopic } from './reviewTopics';

type Params = {
  readonly sessionId: SessionId;
  readonly kind: ReviewThreadKind;
  readonly topic: ReviewTopic;
  readonly threadId: string;
  readonly noteId: string | null;
};

export type ReviewThreadWorld = {
  readonly entry: ResolveQueueItemWithThread;
  readonly comment: PrComment | null;
  readonly attempt: ResolveAttempt | null;
};

const AT = Date.UTC(2026, 11, 15, 10, 0);

export const reviewThreadOf = ({
  sessionId,
  kind,
  topic,
  threadId,
  noteId,
}: Params): ReviewThreadWorld => {
  const shape = REVIEW_THREAD_SHAPES[kind];
  const attemptId = shape.attempt === null ? null : `attempt-${topic.id}`;
  const isProposed = shape.disposition !== null;
  return {
    entry: {
      item: {
        id: `item-${topic.id}`,
        sessionId,
        threadId,
        generation: 0,
        reopenedFromItemId: null,
        candidateRevision: 1,
        approvalState: shape.approval,
        approvedRevision: shape.approval === 'accepted' ? 1 : null,
        approvedReplyHash: null,
        integratedSha: null,
        deferredAt: shape.approval === 'deferred' ? AT : null,
        deliveredAt: null,
        supersededAt: null,
        createdAt: AT,
        updatedAt: AT,
      },
      thread: {
        id: `thread-${topic.id}`,
        sessionId,
        projectId: null,
        prNumber: noteId === null ? 318 : null,
        threadId,
        originKind: noteId === null ? 'review_comment' : 'diff_comment',
        diffCommentId: noteId,
        state: shape.state,
        stage: shape.stage,
        stateReason:
          kind === 'needsRun'
            ? NEEDS_RUN_REASON.stateReasonOf({
                reason: 'It needs a migration and a change in the retry worker.',
              })
            : null,
        revision: 1,
        generation: 0,
        reopenedFromThreadId: null,
        activeAttemptId: attemptId,
        disposition: shape.disposition,
        replyDraft: isProposed ? topic.reply : null,
        commitShas: null,
        fixupOfSha: null,
        replacesSha: null,
        question: kind === 'needs' ? 'Should exhausted retries fail hard or warn?' : null,
        replyPostedAt: null,
        replyId: null,
        githubResolved: null,
        closedAt: kind === 'closed' ? AT : null,
        closedSource: kind === 'closed' ? 'goodboy' : null,
        createdAt: AT,
        updatedAt: AT,
      },
    },
    comment:
      noteId !== null
        ? null
        : {
            id: `comment-${topic.id}`,
            author: topic.author,
            authorAvatarUrl: null,
            body: topic.body,
            createdAt: '2026-12-15T09:30:00.000Z',
            url: `https://example.com/northwind/payments-api/pull/318#discussion_${topic.id}`,
            source: 'review',
            path: topic.path,
            line: topic.line,
            resolved: false,
            outdated: false,
            threadId,
          },
    attempt:
      attemptId === null || shape.attempt === null
        ? null
        : {
            id: attemptId,
            sessionId,
            agentId: brandId<AgentId>({ value: `agent-fix-${topic.id}` }),
            prNumber: 318,
            threadIds: [threadId],
            provider: 'anthropic',
            model: 'claude-sonnet-5',
            effort: 'medium',
            instructions: null,
            phase: shape.attempt,
            mountTarget: null,
            startedAt: AT,
            endedAt: shape.attempt === 'running' ? null : AT,
            error: shape.attempt === 'failed' ? 'The provider returned an overloaded error' : null,
            failureCause: kind === 'needsRun' ? 'needs_a_run' : null,
            createdAt: AT,
            batchId: null,
            copyPath: null,
            launchChoice: null,
          },
  };
};
