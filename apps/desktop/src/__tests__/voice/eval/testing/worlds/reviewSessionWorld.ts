import { brandId, type IsoDateTime, type PrReviewDraft, type SessionId } from '@goodboy/types';
import type { CaseWorld, WorldParams } from './caseWorld';
import { reviewCaseOf } from './reviewCaseOf';
import { reviewGithubOf } from './reviewGithubOf';
import { reviewThreadOf } from './reviewThreadOf';
import type { ReviewThreadKind } from './reviewThreadKinds';
import { REVIEW_TOPICS } from './reviewTopics';

type DraftParams = {
  readonly sessionId: SessionId;
  readonly index: number;
};

const AT = brandId<IsoDateTime>({ value: '2026-12-15T09:45:00.000Z' });

const draftOf = ({ sessionId, index }: DraftParams): PrReviewDraft => {
  const topic = REVIEW_TOPICS[index] ?? REVIEW_TOPICS[0];
  return {
    id: `draft-${topic.id}`,
    sessionId,
    provider: 'github',
    repo: 'northwind/payments-api',
    prNumber: 318,
    path: topic.path,
    line: topic.line,
    startLine: null,
    side: 'new',
    body: topic.body,
    status: 'draft',
    stale: false,
    origin: 'user',
    createdAt: AT,
  };
};

export const reviewSessionWorld = ({ fx, commandId }: WorldParams): CaseWorld => {
  const sessionId = fx.s2.id;
  const isPushing = commandId === 'review.push';
  const kinds: ReadonlyArray<ReviewThreadKind> = isPushing
    ? ['accepted', 'accepted', 'new']
    : ['new', 'new', 'new'];
  const threads = REVIEW_TOPICS.map((topic, index) =>
    reviewThreadOf({
      sessionId,
      kind: kinds[index] ?? 'new',
      topic,
      threadId: `PRRT_thread_${topic.id}`,
      noteId: null,
    }),
  );
  const middle = threads[1]?.entry.thread.threadId ?? '';
  const comments = threads.flatMap((thread) => (thread.comment === null ? [] : [thread.comment]));
  return reviewCaseOf({
    state: {
      drawer: commandId.startsWith('review.')
        ? { kind: 'conversation', sessionId, payload: { threadId: middle } }
        : null,
      sessionGithub: {
        [sessionId]: reviewGithubOf({ comments }),
      },
      sessionResolveQueueItems: { [sessionId]: threads.map((thread) => thread.entry) },
      sessionResolveThreads: { [sessionId]: threads.map((thread) => thread.entry.thread) },
      diffComments:
        commandId === 'review.postNotes'
          ? {
              [sessionId]: [
                {
                  id: 'note-replay-test',
                  sessionId,
                  filePath: 'src/webhooks/retryPolicy.test.ts',
                  body: 'The replay path has no test yet.',
                  status: 'open',
                  createdAt: AT,
                  authorKind: 'user',
                  projectId: fx.payments.id,
                  branch: 'nw/webhook-retry',
                },
              ],
            }
          : {},
      reviewDrafts: commandId.startsWith('writeReview.')
        ? { [sessionId]: [draftOf({ sessionId, index: 0 }), draftOf({ sessionId, index: 1 })] }
        : {},
    },
  });
};
