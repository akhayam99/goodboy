import type { SessionAttentionReason } from '@goodboy/types';

type Params = {
  readonly reason: SessionAttentionReason;
};

const RANK: Readonly<Record<SessionAttentionReason, number>> = {
  'open-question': 1,
  'needs-approval': 1,
  'browser-ask': 1,
  'run-waits-for-go': 1,
  'auto-needs-you': 1,
  'run-paused-at-limit': 1,
  'agent-error': 2,
  'run-stopped': 2,
  'push-failed': 2,
  'ci-failed': 2,
  'plan-approval': 3,
  'changes-requested': 4,
  'fix-needs-you': 4,
  'fix-couldnt-fix': 4,
  'slack-reply-waiting': 4,
  'pr-approved': 5,
  'pr-queued': 5,
  'unread-reply': 5,
};

export const waitingRankOf = ({ reason }: Params): number => RANK[reason];
