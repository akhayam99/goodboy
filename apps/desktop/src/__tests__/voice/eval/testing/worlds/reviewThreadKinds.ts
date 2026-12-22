import type {
  ResolveAttemptPhase,
  ResolveQueueApprovalState,
  ResolveStage,
  ResolveThread,
  ResolveThreadState,
} from '@goodboy/types';

export type ReviewThreadKind =
  | 'new'
  | 'ready'
  | 'needs'
  | 'drafting'
  | 'failed'
  | 'needsRun'
  | 'replyOnly'
  | 'replied'
  | 'accepted'
  | 'skipped'
  | 'closed';

type ReviewThreadShape = {
  readonly state: ResolveThreadState;
  readonly stage: ResolveStage;
  readonly disposition: ResolveThread['disposition'];
  readonly approval: ResolveQueueApprovalState;
  readonly attempt: ResolveAttemptPhase | null;
};

const OPEN: ReviewThreadShape = {
  state: 'open',
  stage: 'new',
  disposition: null,
  approval: 'none',
  attempt: null,
};

export const REVIEW_THREAD_SHAPES: Readonly<Record<ReviewThreadKind, ReviewThreadShape>> = {
  new: OPEN,
  ready: {
    ...OPEN,
    state: 'fixed',
    stage: 'proposed',
    disposition: 'fix',
    attempt: 'finished',
  },
  needs: { ...OPEN, state: 'needs_answer', stage: 'asking', attempt: 'finished' },
  drafting: { ...OPEN, state: 'working', stage: 'working', attempt: 'running' },
  failed: { ...OPEN, state: 'failed', stage: 'failed', attempt: 'failed' },
  needsRun: { ...OPEN, state: 'failed', stage: 'failed', attempt: 'failed' },
  replyOnly: { ...OPEN, state: 'answered', stage: 'proposed', disposition: 'reply' },
  replied: {
    ...OPEN,
    state: 'answered',
    stage: 'approved',
    disposition: 'reply',
    approval: 'accepted',
  },
  accepted: {
    ...OPEN,
    state: 'fixed',
    stage: 'approved',
    disposition: 'fix',
    approval: 'accepted',
  },
  skipped: { ...OPEN, stage: 'parked', approval: 'deferred' },
  closed: { ...OPEN, state: 'closed', stage: 'resolved' },
};
